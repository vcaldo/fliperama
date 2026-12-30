"""Executed over SSH by Terraform. The target needs Python, Compose, curl and dig."""
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time
import uuid


class RolloutError(Exception):
    pass


def require(ok, message):
    if not ok:
        raise RolloutError(message)


def command(*args, input=None, timeout=300):
    # Compose diagnostics/config and Docker inspect can contain secrets.
    result = subprocess.run(args, input=input, capture_output=True, timeout=timeout)
    if result.returncode:
        raise RolloutError(f"Falha em {args[0]} {args[1]} (código {result.returncode})")
    return result.stdout


def docker(*args, **kwargs):
    return command("docker", *args, **kwargs).decode().strip()


def atomic(path, content):
    tmp = path.with_name("." + path.name + ".tmp")
    tmp.write_bytes(content)
    tmp.replace(path)


def link(path, dest):
    tmp = path.with_name("." + path.name + ".tmp")
    tmp.unlink(missing_ok=True)
    tmp.symlink_to(dest)
    tmp.replace(path)


def wait_until(check, seconds, message):
    deadline = time.monotonic() + seconds
    while True:
        try:
            if check():
                return
        except (RolloutError, subprocess.TimeoutExpired):
            pass
        if time.monotonic() >= deadline:
            raise RolloutError(message)
        time.sleep(3)


def http_config(text):
    # Only for the disposable, loopback-only pre-DNS probe.
    return re.sub(r"(?m)^[a-z0-9][a-z0-9., -]+(?= \{$)",
                  lambda m: ", ".join("http://" + h for h in m[0].split(", ")), text)


class Rollout:
    def __init__(self, bundle, root=Path("/opt/stacks/fliperama"), project="fliperama"):
        self.root, self.project = root, project
        self.pin, self.files = bundle["pin"], bundle["files"]
        self.server = bundle["server"]
        self.images = self.pin["images"]
        self.caddy = self.pin["caddy"]
        self.rev = root / "releases" / (self.pin["version"] + "-" + self.pin["sha"])
        self.proxy = root / "proxy" / "Caddyfile"
        self.current = root / "current"
        self.hosts = {"fliperama.fun": None, "bot.fliperama.fun": None}
        for game_id, game in self.pin["games"].items():
            self.hosts[game["name"] + ".fliperama.fun"] = game_id
            if game_id in self.pin["legacy"]:
                self.hosts[game["name"] + ".dibre.fun"] = game_id

    def compose(self, *args):
        return docker("compose", "-p", self.project, "--project-directory", str(self.root),
                      "--env-file", str(self.rev / ".env"), "-f", str(self.rev / "compose.yaml"),
                      "-f", str(self.rev / "compose.prod.yaml"), "-f", str(self.rev / "images.json"), *args)

    def verify_files(self, stage=False):
        if stage:
            self.rev.mkdir(mode=0o700, parents=True, exist_ok=True)
            env = self.root / ".env"
            require(env.is_file() and env.stat().st_mode & 0o777 == 0o600, "Exigido .env privado 0600")
            if not (self.rev / ".env").exists():
                atomic(self.rev / ".env", env.read_bytes())
        artifacts = {Path(path).name: text for path, text in self.files.items()}
        artifacts["images.json"] = json.dumps({"services": {
            name: {"image": ref} for name, ref in self.images.items()}}, sort_keys=True)
        artifacts["release.json"] = json.dumps(self.pin, sort_keys=True)
        for name, text in artifacts.items():
            dest = self.rev / name
            if stage and not dest.exists():
                atomic(dest, text.encode())
            require(dest.read_bytes() == text.encode(), "Revisão divergente em " + name)
        require((self.rev / ".env").stat().st_mode & 0o777 == 0o600, "Permissões do .env")
        model = json.loads(self.compose("config", "--format", "json"))
        self.verify_model(model)
        return model

    def verify_model(self, model):
        services = model["services"]
        require(set(services) == set(self.images) | {"caddy"}, "Serviços divergentes")
        bot = services["bot"]["environment"]
        require(bot["TELEGRAM_ORIGIN"] == "https://bot.fliperama.fun" and
                bot["TELEGRAM_BOT_USERNAME"].lstrip("@").lower() == "fliperamagamesbot" and
                bot["HUGATTO_TELEGRAM_GAME_SHORT_NAME"] == "hugatto" and
                bot["PIRUCKLE_TELEGRAM_GAME_SHORT_NAME"] == "piruckle" and
                re.fullmatch(r"[0-9]+:[a-zA-Z0-9_-]+", bot["TELEGRAM_BOT_TOKEN"]) and
                re.fullmatch(r"[a-zA-Z0-9_-]{1,256}", bot["TELEGRAM_WEBHOOK_SECRET"]) and
                re.fullmatch(r"[a-zA-Z0-9_-]{32,}", bot["PIRUCKLE_INTERNAL_SECRET"]),
                "Revise a configuração privada do bot")
        destinations = []
        for game in self.pin["games"].values():
            name = game["service"]
            key = name.upper().replace("-", "_") + "_ORIGIN"
            require(services[name]["environment"][key] == "https://" + game["name"] + ".fliperama.fun",
                    "Origem privada divergente em " + name)
            if name == "piruckle":
                require(bot[key] == services[name]["environment"][key], "Origem do Piruckle divergente no bot")
            else:
                destinations.append(name.replace("-", "_") + "=http://" + name + ":8080")
        require(sorted(destinations) == sorted(bot["TELEGRAM_REMOTE_GAMES"].split(",")), "Destinos do bot divergentes")
        volumes = [v["name"] for v in model["volumes"].values()]
        require(len(set(volumes)) == len(volumes), "Volumes compartilhados")
        for name, image in {**self.images, "caddy": self.caddy}.items():
            require(services[name]["image"] == image, "Imagem divergente em " + name)

    def stage(self):
        self.verify_files(stage=True)
        for name, image in {**self.images, "caddy": self.caddy}.items():
            print("Baixando", name, image, flush=True)
            try:
                docker("pull", image)
            except RolloutError:
                raise RolloutError("Falha ao baixar " + name) from None
        self.preflight()

    def preflight(self):
        for name, image in self.images.items():
            label = docker("image", "inspect", "-f", '{{index .Config.Labels "org.opencontainers.image.revision"}}', image)
            require(label == self.pin["sha"], "SHA da imagem divergente em " + name)
        docker("run", "--rm", "--pull", "never", "--network", "none", "-i", self.caddy,
               "caddy", "validate", "--config", "-", "--adapter", "caddyfile",
               input=self.files["Caddyfile.fliperama"].encode())

    def prepare_volumes(self, model):
        if self.current.is_symlink():
            previous = set(json.loads((self.current / "release.json").read_text())["images"])
        else:
            # First cut must use the restored databases, never empty scores.
            previous = {"bot", *self.pin["legacy"].values()}
        existing = set(docker("volume", "ls", "-q").splitlines())
        for key in previous & self.images.keys():
            require(model["volumes"][key]["name"] in existing, "Volume anterior ausente para " + key)
        if not self.current.is_symlink():
            # Do not silently bootstrap on empty volumes during the first migration.
            for key in previous & self.images.keys():
                volume = model["volumes"][key]["name"]
                docker("run", "--rm", "--pull", "never", "--network", "none", "--entrypoint", "test",
                       "-v", volume + ":/data:ro", self.caddy, "-s", "/data/telegram.sqlite")
        for volume in model["volumes"].values():
            name = volume["name"]
            if name not in existing:
                docker("volume", "create", name)

    def up(self, *services):
        self.compose("up", "-d", "--no-build", "--pull", "never", "--no-deps",
                     "--wait", "--wait-timeout", "120", *services)

    def install(self):
        model = self.verify_files()
        self.preflight()
        self.prepare_volumes(model)
        self.up(*(name for name in self.images if name != "bot"))
        self.up("bot")
        self.probe(model["networks"]["default"]["name"])
        print("Jogos, bot e rotas privadas verificados", flush=True)

    def probe(self, network):
        candidate = self.rev / "probe.caddyfile"
        atomic(candidate, http_config(self.files["Caddyfile.fliperama"]).encode())
        container = docker("run", "--rm", "-d", "--pull", "never", "--network", network,
                           "--name", self.project + "-probe-" + uuid.uuid4().hex,
                           "-p", "127.0.0.1::80", "-v", str(candidate) + ":/etc/caddy/Caddyfile:ro", self.caddy)
        try:
            port = int(docker("port", container, "80/tcp").split(":")[-1])
            self.verify_routes(port)
        finally:
            docker("rm", "-f", container)
            candidate.unlink(missing_ok=True)

    def verify_routes(self, port=443):
        for host, game_id in self.hosts.items():
            def request(path, post=False):
                url = ("https://" if port == 443 else "http://") + host + ":" + str(port) + path
                args = ["curl", "-qsS", "--noproxy", "*", "--max-time", "5", "--resolve",
                        f"{host}:{port}:127.0.0.1", "-H", "Host: " + host, "-w", "%{http_code}"]
                if post:
                    args.extend(["-d", "{}"])
                data = command(*args, url)
                return int(data[-3:]), data[:-3]

            if game_id:
                wait_until(lambda: request("/healthz")[0] == 200, 300 if port == 443 else 20,
                           "Sem saúde ou certificado para " + host)
                status, body = request(self.pin["games"][game_id]["path"])
                require(status == 200 and hashlib.sha256(body).hexdigest() == self.pin["html"][game_id],
                        "HTML divergente em " + host)
            elif host == "bot.fliperama.fun":
                wait_until(lambda: request("/")[0] == 404, 300 if port == 443 else 20,
                           "Falha na preparação do HTTPS do bot")
                for path in ("/healthz", "/games/hugatto/", "/api/telegram/session", "/api/telegram/webhook/"):
                    for post in (False, True):
                        require(request(path, post)[0] == 404, "Rota indevida no host do bot")
            else:
                wait_until(lambda: request("/")[0] == 302, 300 if port == 443 else 20, "Falha na raiz")
            expected = 403 if host == "bot.fliperama.fun" else 404
            require(request("/api/telegram/webhook")[0] == 404, "GET do webhook em " + host)
            require(request("/api/telegram/webhook", True)[0] == expected, "Webhook incorreto em " + host)
            for path in ("/internal/stats", "/internal/messages", "/internal/launch"):
                require(request(path, path != "/internal/stats")[0] == 404, "API interna em " + host)
            print("Rotas OK", host, flush=True)

    def wait_dns(self):
        names = [host for host in self.hosts if not host.endswith(".dibre.fun")]
        for n in range(1, 6):
            ns = f"ns{n}.linode.com"
            def ready():
                return all(command("dig", "@" + ns, "+norecurse", "+short", "+time=3", "+tries=1",
                                   host, "A").decode().strip() == self.server for host in names)
            wait_until(ready, 600, "DNS ainda não propagado em " + ns)

    def public_config(self):
        return self.files["Caddyfile.fliperama"]

    def reload_proxy(self):
        for action in ("validate", "reload"):
            self.compose("exec", "-T", "caddy", "caddy", action, "--config", "/etc/caddy/Caddyfile")

    def publish(self):
        self.verify_files()
        self.preflight()
        self.wait_dns()
        self.proxy.parent.mkdir(mode=0o700, exist_ok=True)
        previous = self.proxy.read_bytes() if self.proxy.exists() else None
        candidate = self.public_config().encode()
        atomic(self.proxy, candidate)
        try:
            self.up("caddy")
            self.reload_proxy()
            self.verify_routes()
        except Exception:
            if previous is not None:
                atomic(self.proxy, previous)
                self.reload_proxy()
            raise
        if self.current.is_symlink() and self.current.resolve() != self.rev:
            link(self.root / "previous", self.current.resolve())
        link(self.current, self.rev)


def run_release(bundle):
    os.umask(0o077)
    rollout = Rollout(bundle)
    try:
        with (rollout.root / ".rollout.lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            action = bundle["action"]
            print(rollout.pin["version"], rollout.pin["sha"], action, flush=True)
            {"stage": rollout.stage, "install": rollout.install, "publish": rollout.publish}[action]()
    except RolloutError as error:
        raise SystemExit(str(error)) from None
    except Exception as error:
        raise SystemExit("Falha na publicação — " + type(error).__name__) from None
