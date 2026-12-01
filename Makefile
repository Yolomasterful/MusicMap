.PHONY: dev server client install

dev: server client

server:
	npm run server

client:
	npm run dev

# Install dependencies in both folders
install:
	npm install
