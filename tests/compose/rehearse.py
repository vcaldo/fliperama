"""Run the actual host rollout in a unique local Compose project, without DNS or ACME."""
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile

sys.path.insert(0, str(Path.cwd()))
from infra.terraform.dns.rollout import Rollout, docker, http_config, require


class Rehearsal(Rollout):
    def compose(self, *args):
        return docker("compose", "-p", self.project, "--project-directory", str(self.root),
                      "--env-file", str(self.rev / ".env"), "-f", str(self.rev / "compose.yaml"),
                      "-f", str(self.rev / "compose.prod.yaml"),
                      "-f", str(self.root / "test.yaml"), "-f", str(self.rev / "images.json"), *args)

    def verify_model(self, model):
        super().verify_model(model)
        for key, volume in model["volumes"].items():
            require(volume["name"] == self.project + "_" + key, "Volume fora do ensaio")
        for service in model["services"].values():
            for port in service["ports"]:
                require(port["host_ip"] == "127.0.0.1" and port["published"] == "0", "Porta fora do ensaio")

    def wait_dns(self):
        pass

    def public_config(self):
        return http_config(super().public_config())

    def verify_routes(self, port=None):
        if port is None:
            port = int(self.compose("port", "caddy", "80").split(":")[-1])
        super().verify_routes(port)


def rehearse(bundle, root):
    project = bundle["project"]
    require(re.fullmatch(r"ensaio-[0-9a-f-]{36}", project), "Projeto não isolado")
    require(docker("context", "inspect", "--format", "{{.Endpoints.docker.Host}}").startswith("unix://"),
            "Docker remoto")
    require(os.getenv("DOCKER_HOST", "unix://").startswith("unix://"), "Socket remoto")
    require(bundle["fake"]["TELEGRAM_BOT_TOKEN"] == "999:fake", "Credenciais do ensaio")
    prefixes = tuple(name.upper().replace("-", "_") + "_" for name in bundle["pin"]["images"])
    for key in list(os.environ):
        if key.startswith(("COMPOSE", "TELEGRAM", "FLIPERAMA", *prefixes)):
            del os.environ[key]
    (root / ".env").write_text("".join(k + "=" + v + "\n" for k, v in bundle["fake"].items()))
    # The runner can own these files as UID 1001, while the app runs as 1000.
    # Only the public mock module needs to be readable across that boundary.
    mock = root / "mock.mjs"
    shutil.copyfile("tests/compose/mock.mjs", mock)
    mock.chmod(0o644)
    require((root / ".env").stat().st_mode & 0o777 == 0o600, "Ambiente do ensaio exposto")
    overrides = "services:\n  caddy:\n    ports: !override ['127.0.0.1:0:80']\n"
    for name in bundle["pin"]["images"]:
        overrides += f"  {name}:\n    ports: ['127.0.0.1:0:8080']\n"
        if name != "piruckle":
            overrides += ("    environment:\n      NODE_OPTIONS: --import=/mock.mjs\n"
                          "    volumes: ['./mock.mjs:/mock.mjs:ro']\n")
    overrides += "volumes:\n"
    for key in ("caddy_data", "caddy_config"):
        overrides += f"  {key}:\n    name: {project}_{key}\n"
    (root / "test.yaml").write_text(overrides)
    stack = Rehearsal(bundle, root, project)
    stack.stage()
    docker("run", "--rm", "--network", "none", "--pull", "never", "--user", "65534:65534",
           "-v", str(mock) + ":/mock.mjs:ro", "--entrypoint", "test", stack.images["bot"], "-r", "/mock.mjs")
    stack.install()
    stack.publish()
    before = stack.compose("ps", "-q")
    stack.install()
    require(before.splitlines() and sorted(before.splitlines()) == sorted(stack.compose("ps", "-q").splitlines()),
            "Reaplicar a revisão saudável recriou containers")


os.umask(0o077)
with tempfile.TemporaryDirectory() as tmp:
    rehearse(json.load(sys.stdin), Path(tmp))
