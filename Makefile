# Music Matcher: install dependencies and run the API and web app.
# Run `make help` to list targets.

SERVER_DIR := server
CLIENT_DIR := client
ENV_FILE   := .env

.DEFAULT_GOAL := help
.PHONY: help env install install-server install-client dev server client build start create-user clean

help: ## Show available targets
	@grep -E '^[a-zA-Z_-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  %-16s %s\n", $$1, $$2}'

env: ## Create .env from .env.example if it is missing
	@test -f $(ENV_FILE) || (cp .env.example $(ENV_FILE) && echo "Created $(ENV_FILE). Fill in the values before running.")

install-server: ## Install server npm packages
	cd $(SERVER_DIR) && npm install

install-client: ## Install client npm packages
	cd $(CLIENT_DIR) && npm install

install: install-server install-client ## Install all npm packages

dev: env install ## Run the API and web app together (dev mode)
	@$(MAKE) -j2 server client

server: ## Run the API only (port 3001)
	cd $(SERVER_DIR) && npm run dev

client: ## Run the web app only (http://localhost:5173)
	cd $(CLIENT_DIR) && npm run dev

build: install ## Build the React app for production
	cd $(CLIENT_DIR) && npm run build

start: env build ## Build, then run the API serving the built app (http://localhost:3001)
	cd $(SERVER_DIR) && npm start

create-user: env install-server ## Create a user: make create-user USER=alice PASS=secret ROLE=collaborator
	@test -n "$(USER)" -a -n "$(PASS)" || (echo "usage: make create-user USER=name PASS=password [ROLE=normal|collaborator]"; exit 1)
	cd $(SERVER_DIR) && npm run create-user -- "$(USER)" "$(PASS)" "$(or $(ROLE),normal)"

clean: ## Remove node_modules, build output, and the local database
	rm -rf $(SERVER_DIR)/node_modules $(CLIENT_DIR)/node_modules $(CLIENT_DIR)/dist $(SERVER_DIR)/data
