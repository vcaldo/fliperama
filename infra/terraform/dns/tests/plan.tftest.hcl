# Read-only. No provisioner, API, backend or real credentials.
mock_provider "linode" {}
mock_provider "external" {}

override_data {
  target = data.external.release
  values = {
    result = { pin = "{\"version\":\"v1.2.3\",\"sha\":\"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\"}" }
  }
}

run "migration" {
  command = plan
  assert {
    condition = (
      toset(keys(linode_domain_record.game)) == toset(["hugatto", "frisbee", "piruckle", "vestiario"]) &&
      alltrue([for k, r in linode_domain_record.game : r.domain_id == 3780846 && r.name == local.games[k].name]) &&
      alltrue([for k, r in linode_domain_record.public : r.domain_id == 3892548 && r.name == local.records[k]]) &&
      alltrue([for r in concat(values(linode_domain_record.public), values(linode_domain_record.game)) :
        r.record_type == "A" && r.target == "172.233.108.136" && r.ttl_sec == 300
      ])
    )
    error_message = "Registros antigos ou novos divergentes."
  }
  assert {
    condition = (
      linode_domain_record.public["apex"].name == "" &&
      linode_domain_record.public["bot"].name == "bot" &&
      length(linode_domain_record.public) == length(local.games) + 2 &&
      linode_domain_record.public["frisbee"].name == "tabelinha" &&
      linode_domain_record.public["submare"].name == "submare" &&
      local.games.submare.service == "submare" && local.games.submare.path == "/games/submare/telegram" &&
      terraform_data.stage.triggers_replace[1] == sha256(local.pin) &&
      data.external.release.query.version == ""
    )
    error_message = "Raiz, bot, Tabelinha, Submaré ou versão padrão divergente."
  }
}

run "explicit_version" {
  command = plan
  variables { release_version = "v1.2.3" }
  assert {
    condition     = data.external.release.query.version == "v1.2.3"
    error_message = "Versão explícita ignorada."
  }
}

run "no_docker_tag" {
  command = plan
  variables { release_version = "latest" }
  expect_failures = [var.release_version]
}

run "return_legacy" {
  command = plan
  variables { legacy_on_source = true }
  assert {
    condition = (
      alltrue([for r in linode_domain_record.game : r.target == "172.233.123.150"]) &&
      alltrue([for r in linode_domain_record.public : r.target == "172.233.108.136"])
    )
    error_message = "A reversão deve preservar o DNS da zona nova."
  }
}
