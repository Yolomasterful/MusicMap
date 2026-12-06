ENV := .env
.PHONY: dev api web install build start user clean

dev: install
	@$(MAKE) -j2 api web

api:
	cd server && npm run dev

web:
	cd client && npm run dev

install: $(ENV)
	cd server && npm install
	cd client && npm install

$(ENV):
	cp .env.example $(ENV)
	@echo "Created $(ENV). Fill in the values, then run make dev."

build: install
	cd client && npm run build

start: build
	cd server && npm start

user: install
	cd server && npm run create-user -- "$(USER)" "$(PASS)" "$(or $(ROLE),normal)"

clean:
	rm -rf server/node_modules client/node_modules client/dist server/data
