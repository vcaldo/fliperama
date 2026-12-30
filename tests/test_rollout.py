from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch, call

from infra.terraform.dns import rollout


class RolloutTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.stack = rollout.Rollout({
            "server": "192.0.2.1",
            "pin": {"version": "v1.0.0", "sha": "a" * 40, "games": {}, "legacy": {},
                    "images": {"bot": "bot-image", "novo": "novo-image"}, "caddy": "caddy-image"},
            "files": {"Caddyfile.fliperama": "candidate"},
        }, Path(tmp.name), "local")
        self.stack.verify_files = Mock(return_value={"networks": {"default": {"name": "local"}}})
        self.stack.compose = Mock()
        self.stack.wait_dns = Mock()
        self.stack.verify_routes = Mock()

    @patch.object(rollout, "docker")
    def test_pull_failure_before_any_service(self, docker):
        docker.side_effect = ["ok", "ok", rollout.RolloutError("registry unavailable")]
        with self.assertRaisesRegex(rollout.RolloutError, "baixar caddy"):
            self.stack.stage()
        self.assertEqual(docker.call_args_list, [call("pull", ref) for ref in ("bot-image", "novo-image", "caddy-image")])
        self.stack.compose.assert_not_called()

    @patch.object(rollout, "docker")
    def test_image_label_and_caddy_checked_before_up(self, docker):
        for failure in (["old"], ["a" * 40, "a" * 40, rollout.RolloutError("config")]):
            docker.side_effect = failure
            with self.assertRaises(rollout.RolloutError):
                self.stack.install()
            self.stack.compose.assert_not_called()

    @patch.object(rollout, "docker")
    def test_new_game_creates_only_missing_volume_and_refuses_missing_previous(self, docker):
        model = {"volumes": {"bot": {"name": "bot"}, "novo": {"name": "novo"}}}
        docker.return_value = ""
        with self.assertRaisesRegex(rollout.RolloutError, "anterior"):
            self.stack.prepare_volumes(model)
        docker.assert_called_once_with("volume", "ls", "-q")
        docker.return_value = "bot\n"
        self.stack.prepare_volumes(model)
        docker.assert_called_with("volume", "create", "novo")

    def test_game_health_failure_stops_before_bot_and_probe(self):
        self.stack.preflight = Mock()
        self.stack.prepare_volumes = Mock()
        self.stack.compose.side_effect = rollout.RolloutError("unhealthy")
        self.stack.probe = Mock()
        with self.assertRaisesRegex(rollout.RolloutError, "unhealthy"):
            self.stack.install()
        args = self.stack.compose.call_args.args
        self.assertIn("--no-build", args)
        self.assertIn("--wait", args)
        self.assertIn("never", args)
        self.assertEqual(args[-1], "novo")
        self.stack.probe.assert_not_called()

    @patch.object(rollout, "command")
    def test_waits_for_bot_on_each_authoritative_server(self, command):
        command.return_value = b"192.0.2.1\n"
        rollout.Rollout.wait_dns(self.stack)
        bot = [c.args for c in command.call_args_list if c.args[-2] == "bot.fliperama.fun"]
        self.assertEqual([args[1] for args in bot], [f"@ns{n}.linode.com" for n in range(1, 6)])
        self.assertTrue(all("+norecurse" in args for args in bot))

    @patch.object(rollout, "command")
    def test_rejects_wrong_webhook_before_advancing_current(self, command):
        def response(*args):
            url = args[-1]
            if url == "https://fliperama.fun:443/":
                return b"302"
            if url == "https://bot.fliperama.fun:443/api/telegram/webhook" and "-d" in args:
                return b"200"  # A request without the shared secret must be rejected.
            return b"404"

        self.stack.preflight = Mock()
        del self.stack.verify_routes  # Exercise the real checks with a simulated HTTP client.
        self.stack.proxy.parent.mkdir()
        self.stack.proxy.write_text("previous")
        command.side_effect = response
        with self.assertRaisesRegex(rollout.RolloutError, "Webhook incorreto em bot"):
            self.stack.publish()
        self.assertEqual(self.stack.proxy.read_text(), "previous")
        self.assertFalse(self.stack.current.is_symlink())

    def test_dns_or_tls_failure_keeps_previous_revision_and_restores_proxy(self):
        self.stack.preflight = Mock()
        self.stack.proxy.parent.mkdir()
        self.stack.proxy.write_text("previous")
        self.stack.wait_dns.side_effect = rollout.RolloutError("DNS")
        with self.assertRaisesRegex(rollout.RolloutError, "DNS"):
            self.stack.publish()
        self.stack.compose.assert_not_called()
        self.stack.wait_dns.side_effect = None
        self.stack.verify_routes.side_effect = rollout.RolloutError("TLS")
        with self.assertRaisesRegex(rollout.RolloutError, "TLS"):
            self.stack.publish()
        self.assertEqual(self.stack.proxy.read_text(), "previous")
        self.assertFalse(self.stack.current.is_symlink())
        actions = [c.args[4] for c in self.stack.compose.call_args_list if c.args[0] == "exec"]
        self.assertEqual(actions, ["validate", "reload", "validate", "reload"])

    def test_success_and_repeat_retain_previous_symlink(self):
        self.stack.preflight = Mock()
        old = self.stack.root / "prior"
        old.mkdir()
        self.stack.current.symlink_to(old)
        self.stack.rev.mkdir(parents=True)
        self.stack.publish()
        self.stack.publish()
        self.assertEqual(self.stack.current.resolve(), self.stack.rev)
        self.assertEqual((self.stack.root / "previous").resolve(), old)
        self.assertEqual(self.stack.proxy.read_text(), "candidate")
