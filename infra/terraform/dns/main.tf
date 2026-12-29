locals {
  # Zona existente dibre.fun. A zona e os demais registros ficam fora do estado.
  domain_id = 3780846
  games = {
    hugatto   = { name = "hugatto", type = "A", target = "172.233.123.150", ttl_sec = 0 }
    frisbee   = { name = "tabelinha", type = "A", target = "172.233.123.150", ttl_sec = 0 }
    piruckle  = { name = "piruckle", type = "A", target = "172.233.123.150", ttl_sec = 0 }
    vestiario = { name = "vestiario", type = "A", target = "172.233.123.150", ttl_sec = 0 }
  }
}

resource "linode_domain_record" "game" {
  for_each    = local.games
  domain_id   = local.domain_id
  name        = each.value.name
  record_type = each.value.type
  target      = each.value.target
  ttl_sec     = each.value.ttl_sec

  lifecycle {
    prevent_destroy = true
  }
}
