# Legal Dashboard

Контрольная точка исходников: **1.1.0**. Для сборки используется Node.js 22.12+ или 24 LTS и npm.
В репозитории находятся исходники приложения, сервера, карты, шаблоны и файлы сборки.
Рабочие базы, загруженные пользователями документы, зависимости и готовые EXE в Git не включаются.
Готовые приложения публикуются отдельно в GitHub Releases.

Рабочий проект судебного dashboard с Gridstack-виджетами, готовой картой и сборкой в Windows `.exe`.

## Быстрый запуск в браузере

```bash
npm ci
npm --prefix external/your-map-source ci
npm run build:map
npm run dev -- --host 127.0.0.1 --port 5174
```

Открой:

```text
http://127.0.0.1:5174/
```

## Запуск desktop-версии без упаковки

```bash
npm ci
npm --prefix external/your-map-source ci
npm run desktop:dev
```

Или двойным кликом:

```text
run-desktop-dev.bat
```

## Сборка в Windows .exe

Самый простой способ:

```text
build-exe.bat
```

Или через терминал:

```bash
npm ci
npm --prefix external/your-map-source ci
npm run dist:win
```

Готовые файлы появятся в папке:

```text
release/
```

Обычно будут созданы:

```text
Legal Dashboard-1.1.0-x64-Setup.exe
Legal Dashboard-1.1.0-x64-Portable.exe
```

## Отдельный EXE карты

Исходники интерфейса карты находятся в `external/your-map-source/`,
а Electron-оболочка и её настройки сборки в `release-map-exe/staging/`.
После установки зависимостей основного проекта выполните в PowerShell:

```powershell
npm.cmd --prefix external/your-map-source ci
npm.cmd --prefix external/your-map-source run build
npm.cmd --prefix release-map-exe/staging ci
Copy-Item -LiteralPath external/your-map-source/dist -Destination release-map-exe/staging -Recurse -Force
node node_modules/electron-builder/cli.js --projectDir release-map-exe/staging --win portable --x64
```

Результат: `release-map-exe/portable/Legal Dashboard Map.exe`.

## Что внутри

- Главное меню с Gridstack-виджетами.
- Режим редактирования через кнопку `✎`.
- Добавление, удаление, сохранение и сброс виджетов.
- Разделы:
  - общий перечень дел;
  - контрольные дела;
  - исполнительные производства;
  - календарь;
  - график заседаний;
  - карта.
- Карта подключена из переданного `map.zip`.
- Для desktop-версии добавлен встроенный локальный сервер и proxy для:
  - `/nspd`;
  - `/fg`;
  - `/pkk`;
  - `/pkkros`;
  - `/nominatim`.

## Важно

Для первой сборки нужен интернет, потому что `npm install` скачивает Electron и electron-builder.

После сборки пользователь сможет запускать приложение как обычную Windows-программу без терминала.
