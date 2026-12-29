terraform {
  required_version = ">= 1.5.0"
  required_providers {
    external = {
      source  = "hashicorp/external"
      version = "~> 2.3"
    }
    linode = {
      source  = "linode/linode"
      version = "~> 4.11"
    }
  }
  backend "local" {}
}

provider "linode" {}
