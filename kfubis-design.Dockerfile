# 한방유비스 홈페이지 — nginx 이미지 (관리자 화면 빌드 결과를 넣어 둠)
# docker-compose.prod.yml 이 admin/ 폴더를 빌드 재료로 씀 (서버에 node 설치 필요 없음)
#   시안 폴더는 이미지에 넣지 않고 compose 에서 연결 → 시안은 git pull 만으로 반영
#   관리자 화면은 이미지에 들어감 → admin/ 이 바뀌면 --build 로 다시 만들어야 반영

# 1) 관리자 화면 빌드 (React + Vite)
FROM node:22-alpine AS admin
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# 2) nginx + 관리자 빌드 결과
FROM nginx:1.28-alpine
COPY --from=admin /app/dist /var/www/kfubis-admin
