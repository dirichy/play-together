FROM python:3.13-alpine AS build
WORKDIR /site
COPY scripts/build.py scripts/check_site.py ./scripts/
COPY index.html ./
COPY lib/random.js lib/sha256.js lib/session-link.js lib/confirm.js lib/players.js lib/players.css lib/secret.js ./lib/
COPY assets/home.css ./assets/
COPY topten/index.html topten/style.css topten/game.js topten/dom.js topten/sort.js topten/app.js ./topten/
COPY decrypto/index.html decrypto/machine.html decrypto/board.html decrypto/style.css decrypto/core.js decrypto/machine.js decrypto/board.js ./decrypto/
COPY codenames/index.html codenames/style.css codenames/core.js codenames/app.js ./codenames/
COPY fakeartist/index.html fakeartist/style.css fakeartist/core.js fakeartist/canvas.js fakeartist/app.js ./fakeartist/
COPY demos/index.html demos/style.css demos/frame.js demos/scenarios.js demos/player.js ./demos/
COPY topten/demo.md ./topten/
COPY decrypto/demo.md ./decrypto/
COPY codenames/demo.md ./codenames/
COPY fakeartist/demo.md ./fakeartist/
COPY data/catalog.js ./data/
COPY data/questions/scale/*.js ./data/questions/scale/
COPY data/words/*.js ./data/words/
RUN python scripts/build.py && python scripts/check_site.py

FROM nginx:stable-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /site/dist/ /usr/share/nginx/html/
EXPOSE 8080
