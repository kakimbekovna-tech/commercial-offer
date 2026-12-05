# КП-за-Минуту

MVP сервиса интерактивных коммерческих предложений: короткая ссылка для клиента, **квиз-калькулятор сметы**, трекинг просмотров и уведомления владельцу в Telegram.

## Возможности

### Для исполнителя (дашборд)

- Регистрация / вход, демо-логин (опционально)
- Создание и редактирование КП: позиции, скидка, предоплата, срок действия
- Опциональные позиции сметы (клиент включает или пропускает)
- Публичная ссылка `/p/<slug>`, дублирование КП
- Настройки компании: бренд, контакты, реквизиты, Telegram Chat ID
- Уведомления о просмотре и согласовании в Telegram

### Для клиента (публичная страница)

- Пошаговый **квиз-калькулятор** вместо статичного списка
- Живой пересчёт итога, скидки и предоплаты
- Согласование сметы (диалог + фиксация выбранных опций)
- Печать / PDF через браузер
- Контакты исполнителя (телефон, Telegram)

## Квиз-калькулятор

Компонент: `src/components/proposal/ProposalQuizCalculator.tsx`  
Расчёты и формат денег: `src/lib/calculations.ts`

### Шаги

1. **Базовый состав** — обязательные позиции (всегда в смете)
2. **Опции** — по одной на шаг: «Да, включить» / «Нет, пропустить»
3. **Итоговая смета** — состав, пропущенные опции, итог, предоплата, остаток → «Согласовать»

После согласования или истечения срока квиз блокируется: показывается статичный состав.

### Поведение (краевые случаи)

| Ситуация | Поведение |
|---|---|
| «Далее» без выбора на шаге опции | Переход **не** выполняется; текст: «Выберите один из вариантов, чтобы продолжить». Ответ «Нет» (`false`) считается валидным |
| «Назад» | Ответы **сохраняются** в состоянии `answers`; при возврате на шаг подсветка «Да/Нет» восстанавливается |
| Формат цены | `formatMoney`: `Intl.NumberFormat("ru-RU")` + `₸` по умолчанию. Пример: `1 500 000 ₸` (неразрывный пробел как разделитель тысяч). Суммы округляются до целых |

Невыбранные опции не входят в итог, пока клиент явно не ответит «Да».

## Стек

- Next.js 14 (App Router) + TypeScript
- Prisma + PostgreSQL
- Tailwind CSS + shadcn/ui
- Zod + React Hook Form
- Telegram Bot API (`fetch`)
- Docker Compose + Caddy (HTTPS)

## Быстрый старт (локально, Docker)

```bash
cp .env.example .env
# задайте POSTGRES_PASSWORD, SESSION_SECRET (≥32 символов)
# для HTTP без HTTPS: COOKIE_SECURE=false
# при необходимости демо-кнопки: ALLOW_DEMO_AUTH=true

docker compose up -d --build
```

Откройте [http://localhost](http://localhost) (Caddy → `app:3000`).  
Порт `3000` наружу **не публикуется** — только через Caddy.

Миграции применяются при старте `app`. Сид демо-данных:

```bash
docker compose exec app npx tsx prisma/seed.ts
```

## Переменные окружения

См. `.env.example`. Ключевые:

| Переменная | Prod |
|---|---|
| `SESSION_SECRET` | обязательно, ≥32 символов (`openssl rand -hex 32`) |
| `POSTGRES_PASSWORD` | сильный пароль (compose подставит его в `DATABASE_URL`) |
| `DOMAIN` | ваш домен, DNS A/AAAA на VPS |
| `NEXT_PUBLIC_APP_URL` | `https://yourdomain.com` |
| `COOKIE_SECURE` | `true` |
| `ALLOW_DEMO_AUTH` | `false` |
| `TELEGRAM_BOT_TOKEN` | токен бота |

## Деплой на VPS (Ubuntu + Docker Compose)

### 1. Подготовка сервера

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install curl git ufw -y

curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker "$USER"   # затем перелогиньтесь
docker compose version

# HTTPS/HTTP только через Caddy
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

DNS: запись **A** (и при необходимости **AAAA**) домена → IP VPS.

### 2. Клон и боевой `.env`

```bash
sudo mkdir -p /opt/commercialoffer
sudo chown "$USER":"$USER" /opt/commercialoffer
git clone <ваш-url-репозитория> /opt/commercialoffer
cd /opt/commercialoffer

cp .env.example .env
nano .env
```

Минимум в `.env` на проде:

```env
DOMAIN=yourdomain.com
NEXT_PUBLIC_APP_URL=https://yourdomain.com
COOKIE_SECURE=true
ALLOW_DEMO_AUTH=false
SESSION_SECRET=<openssl rand -hex 32>
POSTGRES_USER=app
POSTGRES_PASSWORD=<сильный-пароль>
POSTGRES_DB=proposals_db
TELEGRAM_BOT_TOKEN=<токен>
```

`Caddyfile` уже использует `{$DOMAIN}` — отдельный правки домена в файле не нужны, достаточно `.env`.

### 3. Запуск

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f app
```

Caddy выпустит Let's Encrypt, сайт будет на `https://yourdomain.com`.

### 4. Обновление

```bash
cd /opt/commercialoffer
git pull
docker compose up -d --build
```

### 5. Бэкап БД

```bash
# Linux на сервере
./scripts/backup-db.sh

# Windows (локально)
./scripts/backup-db.ps1
```

Дампы пишутся в `backups/` (в git не попадают).

## Локальная разработка (без полного compose)

```bash
docker compose up -d db
cp .env.example .env
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

## Структура (ключевые пути)

```
src/app/p/[slug]/          # публичное КП
src/app/dashboard/         # кабинет исполнителя
src/components/proposal/   # квиз, трекинг, согласование
src/lib/calculations.ts    # сметы + formatMoney
prisma/                    # схема и миграции
```

## Полезные команды

```bash
npm run dev          # локальная разработка
npm run build        # production-сборка
npm run db:seed      # демо-пользователь + стартовые КП
npm run db:studio    # Prisma Studio
npx tsc --noEmit     # проверка типов
docker compose logs -f app caddy db
```
