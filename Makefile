# CCAR-F practice exam. Run `make` to list the commands.
# Needs Node 22 or later; nothing to install.
# On Windows, use make.ps1 instead (same commands); keep the two in step.

EDITION ?= $(shell ls -1 exam | sort | tail -1)
PORT ?= 8080
NODE ?= node
RUN = EDITION=$(EDITION) $(NODE)

.DEFAULT_GOAL := help
.PHONY: help serve build validate check stats gaps test import mindmap new-edition publish clean

help: ## List the commands
	@printf "CCAR-F practice exam (edition $(EDITION))\n\n"
	@awk 'BEGIN {FS = ":.*## "} /^[a-z-]+:.*## / {printf "  make %-13s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@printf "\nVariables: EDITION=$(EDITION)  PORT=$(PORT)  YEAR=<year> (for new-edition)\n"

serve: build ## Build, then run the app at http://localhost:8080 (PORT=8091 to change)
	@$(NODE) scripts/serve.mjs $(PORT)

build: validate ## Assemble dist/ (app, question bank, study guide) for EDITION
	@$(RUN) scripts/build.mjs

validate: ## Check the question bank; errors fail, warnings advise
	@$(RUN) scripts/validate.mjs

check: test ## Tests plus strict validation (warnings fail too), before publishing
	@$(RUN) scripts/validate.mjs --strict

stats: ## Coverage per domain, task and scenario, and unique mocks available
	@$(RUN) scripts/stats.mjs

gaps: ## Questions still needed, per task and scenario
	@$(RUN) scripts/stats.mjs --gaps

test: ## Unit tests for selection, scoring, option shuffling and the mind map
	@$(NODE) --test tests/*.test.mjs

import: ## Re-import the community practice exam markdown (keeps edited questions)
	@$(RUN) scripts/import-markdown.mjs

mindmap: ## Regenerate the Mermaid mind map and its SVG from docs/mindmap/ccar-f-mindmap.puml
	@$(NODE) scripts/mindmap.mjs

new-edition: ## Start next year's bank: make new-edition YEAR=2027
	@test -n "$(YEAR)" || { echo "Usage: make new-edition YEAR=2027"; exit 1; }
	@$(NODE) scripts/new-edition.mjs $(YEAR)

publish: build ## Build, then show how to publish dist/ as a Claude artifact
	@printf "\ndist/ is ready. In Claude Code, ask:\n  \"Publish dist/ to the practice exam artifact\"\n"
	@printf "Claude reads the artifact slug from .claude/CLAUDE.md and republishes every file in dist/.\n"

clean: ## Remove dist/
	@rm -rf dist
