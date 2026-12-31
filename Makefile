.PHONY: help dev-up dev-status dev-logs dev-down prod-status prod-plan prod-deploy

help:
	@echo "make dev-up"
	@echo "make dev-status"
	@echo "make dev-logs [SERVICE=piruckle]"
	@echo "make dev-down"
	@echo "make prod-status [VERSION=v1.2.3]"
	@echo "make prod-plan [VERSION=v1.2.3]"
	@echo "make prod-deploy"

DEV_COMPOSE := docker compose --env-file .env.example -f compose.yaml -f compose.override.yaml
DEV_URLS := $(DEV_COMPOSE) ps --format "{{if and .Publishers (.Label \"fliperama.title\")}}{{.Label \"fliperama.title\"}}  http://{{(index .Publishers 0).URL}}:{{(index .Publishers 0).PublishedPort}}{{.Label \"fliperama.path\"}}{{end}}"

dev-up:
	@$(DEV_COMPOSE) up -d --build --wait
	@$(DEV_URLS)

dev-status:
	@$(DEV_COMPOSE) ps --all
	@$(DEV_URLS)

# Only pass a service name from Compose to the shell.
override SERVICE := $(value SERVICE)
log_service = $(filter $(shell $(DEV_COMPOSE) config --services),$(SERVICE))
dev-logs:
	$(if $(word 2,$(SERVICE)),$(error Informe apenas um serviço))
	@$(DEV_COMPOSE) logs -f $(if $(SERVICE),-- $(or $(log_service),$(error Serviço desconhecido)))

dev-down:
	@$(DEV_COMPOSE) down

# Pass the literal value in the environment, never as shell code.
override VERSION := $(value VERSION)
export VERSION
unexport NODE_DEBUG

prod-status prod-plan prod-deploy:
	@node tools/prod.mjs $@
