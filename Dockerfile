FROM python:3.13-alpine AS build
WORKDIR /site
COPY scripts/build.py scripts/check_site.py ./scripts/
COPY index.html ./
COPY assets/home.css ./assets/
COPY topten/index.html topten/style.css topten/questions.js topten/game.js topten/dom.js topten/sort.js topten/app.js ./topten/
COPY decrypto/index.html decrypto/machine.html decrypto/board.html decrypto/style.css decrypto/words.js decrypto/core.js decrypto/machine.js decrypto/board.js ./decrypto/
RUN python scripts/build.py && python scripts/check_site.py

FROM nginx:stable-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /site/dist/ /usr/share/nginx/html/
EXPOSE 8080
