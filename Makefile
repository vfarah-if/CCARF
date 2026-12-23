# CCAR-F practice exam. Run `make` to list the commands.
# Needs Node 22.8 or later (and Google Chrome for the browser tests). Serving, building
# and testing install nothing; lint, format and check install Biome from package-lock.json.
# On Windows, use make.ps1 instead (same commands); keep the two in step.

EDITION ?= $(shell ls -1 exam | sort | tail -1)
PORT ?= 8080
NODE ?= node
RUN = EDITION=$(EDITION) $(NODE)

# Unit tests run in Node, and browser tests drive the built app in headless
# Chrome (found automatically, or set CHROME_PATH).
UNIT_TESTS = tests/*.test.mjs
BROWSER_TESTS = tests/e2e/*.test.mjs
# Coverage of app/ and scripts/ from both suites; each measure must reach COVERAGE_MIN percent.
COVERAGE_MIN ?= 90
COVERAGE = --experimental-test-coverage --test-coverage-include='app/**' --test-coverage-include='scripts/**' \
	--test-coverage-lines=$(COVERAGE_MIN) --test-coverage-branches=$(COVERAGE_MIN) --test-coverage-functions=$(COVERAGE_MIN)

# Biome, the linter and formatter, is the one dev dependency, pinned in package-lock.json.
# npm writes node_modules/.package-lock.json on every install, so it is newer than the
# lockfile until the lockfile changes. --ignore-scripts keeps package install scripts from running.
BIOME = $(NODE) node_modules/@biomejs/biome/bin/biome
DEPS = node_modules/.package-lock.json

.DEFAULT_GOAL := help
.PHONY: help serve build validate check lint format stats gaps test test-e2e test-all coverage import mindmap new-edition publish clean

help: ## List the commands
	@printf "CCAR-F practice exam (edition $(EDITION))\n\n"
	@awk 'BEGIN {FS = ":.*## "} /^[a-z0-9-]+:.*## / {printf "  make %-13s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@printf "\nVariables: EDITION=$(EDITION)  PORT=$(PORT)  YEAR=<year> (for new-edition)  COVERAGE_MIN=$(COVERAGE_MIN)\n"

serve: build ## Build, then run the app at http://localhost:8080 (PORT=8091 to change)
	@$(NODE) scripts/serve.mjs $(PORT)

build: validate ## Assemble dist/ (app, question bank, study guide) for EDITION
	@$(RUN) scripts/build.mjs

validate: ## Check the question bank; errors fail, warnings advise
	@$(RUN) scripts/validate.mjs

check: lint coverage ## Lint, every test with the coverage gate, then strict validation; must pass before publishing
	@$(RUN) scripts/validate.mjs --strict

lint: $(DEPS) ## Lint and check formatting with Biome; changes nothing, fails on any problem
	@$(BIOME) ci .

format: $(DEPS) ## Format the code and apply Biome's safe fixes
	@$(BIOME) check --write .

$(DEPS): package-lock.json
	npm ci --ignore-scripts --no-audit --no-fund

stats: ## Coverage per domain, task and scenario, and unique mocks available
	@$(RUN) scripts/stats.mjs

gaps: ## Questions still needed, per task and scenario
	@$(RUN) scripts/stats.mjs --gaps

test: ## Unit tests: app logic, storage, theme, build scripts and validator (no browser)
	@$(NODE) --test $(UNIT_TESTS)

test-e2e: ## Browser tests: the built app in headless Chrome (CHROME_PATH=... if not found)
	@$(NODE) --test $(BROWSER_TESTS)

test-all: ## Unit and browser tests together
	@$(NODE) --test $(UNIT_TESTS) $(BROWSER_TESTS)

coverage: ## Unit and browser tests with a coverage report; fails under COVERAGE_MIN% (90)
	@$(NODE) --test $(COVERAGE) $(UNIT_TESTS) $(BROWSER_TESTS)

import: ## Re-import the community practice exam markdown (keeps edited questions)
	@$(RUN) scripts/import-markdown.mjs

mindmap: ## Regenerate the Mermaid mind map and its SVG from docs/mindmap/ccar-f-mindmap.puml
	@$(NODE) scripts/mindmap.mjs

new-edition: ## Start next year's bank: make new-edition YEAR=2027
	@test -n "$(YEAR)" || { echo "Usage: make new-edition YEAR=2027"; exit 1; }
	@$(NODE) scripts/new-edition.mjs $(YEAR)

publish: check build ## Check, build, then show how to publish dist/ as a Claude artifact
	@printf "\ndist/ is ready. In Claude Code, ask:\n  \"Publish dist/ to the practice exam artifact\"\n"
	@printf "Claude reads the artifact slug from .claude/CLAUDE.md and republishes every file in dist/.\n"

clean: ## Remove dist/
	@rm -rf dist
