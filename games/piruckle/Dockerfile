FROM node:24-alpine AS dictionaries
WORKDIR /build
RUN apk add --no-cache hunspell hunspell-dev hunspell-pt-br hunspell-en-us gcc musl-dev
COPY games/piruckle/dictionary/ ./dictionary/
COPY games/piruckle/public/letters.js ./public/
RUN gcc -shared -fPIC -O2 -I/usr/local/include/node dictionary/hunspell.c \
      -lhunspell-1.7 -o dictionary/hunspell.node && \
    cd /usr/share/hunspell && \
    set -o pipefail && \
    (unmunch pt_BR.dic pt_BR.aff 2>/dev/null | iconv -f ISO8859-1 -t UTF-8 && \
     unmunch en_US.dic en_US.aff 2>/dev/null) | node /build/dictionary/build.js

FROM node:24-alpine
WORKDIR /srv/fliperama
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 FLIPERAMA_DATA_DIR=/data
COPY package.json package-lock.json ./
RUN apk add --no-cache libhunspell && \
    npm ci --omit=dev --ignore-scripts --no-audit --no-fund && \
    mkdir /data && chown node:node /data
COPY --from=dictionaries /usr/share/hunspell/ /usr/share/hunspell/
COPY --from=dictionaries /build/dictionary/*.node /build/dictionary/*.txt ./games/piruckle/dictionary/
COPY server/public/ ./server/public/
COPY server/access.js server/http.js server/static.js server/telegram.js server/telegram-store.js ./server/
COPY games/piruckle/ ./games/piruckle/
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "--max-old-space-size=32", "games/piruckle/server.js"]
