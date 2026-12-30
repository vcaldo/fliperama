.PHONY: help prod-status prod-plan prod-deploy

help:
	@echo "make prod-status [VERSION=v1.2.3]"
	@echo "make prod-plan [VERSION=v1.2.3]"
	@echo "make prod-deploy"

# Pass the literal value in the environment, never as shell code.
override VERSION := $(value VERSION)
export VERSION
unexport NODE_DEBUG

prod-status prod-plan prod-deploy:
	@node tools/prod.mjs $@
