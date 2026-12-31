variable "legacy_on_source" {
  description = "Só na reversão do corte, após recuperar os dados e o receptor na origem."
  type        = bool
  default     = false
}

variable "release_version" {
  description = "Tag estável ou vazio para a última release publicada no GitHub."
  type        = string
  default     = ""
  validation {
    condition     = var.release_version == "" || can(regex("^v(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$", var.release_version))
    error_message = "Use uma versão como v1.2.3."
  }
}

locals {
  server = "172.233.108.136"
  # Key = games/<id>. Path is the actual HTTPS launch path, without #code.
  games = {
    hugatto   = { name = "hugatto", service = "hugatto", path = "/games/hugatto/telegram" }
    frisbee   = { name = "tabelinha", service = "tabelinha", path = "/" }
    submare   = { name = "submare", service = "submare", path = "/games/submare/telegram" }
    piruckle  = { name = "piruckle", service = "piruckle", path = "/games/piruckle/telegram" }
    vestiario = { name = "vestiario", service = "vestiario", path = "/games/vestiario/telegram" }
  }
  # Keep the original Terraform addresses. New games only get fliperama.fun.
  legacy = {
    hugatto   = "hugatto"
    frisbee   = "tabelinha"
    piruckle  = "piruckle"
    vestiario = "vestiario"
  }
  records = merge({ apex = "", bot = "bot" }, { for id, game in local.games : id => game.name })
}

# The only read of "latest". A saved plan contains public pins, never the .env.
data "external" "release" {
  program = ["node", "${path.module}/release.mjs", "plan"]
  query = {
    version = var.release_version
    games   = jsonencode(local.games)
    legacy  = jsonencode(local.legacy)
  }
}

locals {
  pin = data.external.release.result.pin
  operator = {
    FLIPERAMA_PIN    = local.pin
    FLIPERAMA_SERVER = local.server
  }
}

resource "terraform_data" "stage" {
  triggers_replace = [local.server, sha256(local.pin)]
  provisioner "local-exec" {
    interpreter = ["node", "${path.module}/release.mjs"]
    command     = "stage"
    environment = local.operator
  }
}

resource "terraform_data" "install" {
  triggers_replace = terraform_data.stage.id
  provisioner "local-exec" {
    interpreter = ["node", "${path.module}/release.mjs"]
    command     = "install"
    environment = local.operator
  }
}

# Caddy's private route probe has already served the exact release HTML.
resource "linode_domain_record" "public" {
  for_each    = local.records
  domain_id   = 3892548
  name        = each.value
  record_type = "A"
  target      = local.server
  ttl_sec     = 300
  depends_on  = [terraform_data.install]

  lifecycle {
    prevent_destroy = true
  }
}

# Only start ACME once the new records exist. Verify the TLS endpoints by IP
# (including the old names) before moving the four existing A records.
resource "terraform_data" "publish" {
  triggers_replace = [
    terraform_data.install.id,
    { for key, record in linode_domain_record.public : key => record.id },
  ]
  provisioner "local-exec" {
    interpreter = ["node", "${path.module}/release.mjs"]
    command     = "publish"
    environment = local.operator
  }
}

resource "linode_domain_record" "game" {
  for_each    = local.legacy
  domain_id   = 3780846
  name        = each.value
  record_type = "A"
  target      = var.legacy_on_source ? "172.233.123.150" : local.server
  ttl_sec     = 300
  depends_on  = [terraform_data.publish]

  lifecycle {
    prevent_destroy = true
  }
}

output "release" {
  value = jsondecode(local.pin)
}
