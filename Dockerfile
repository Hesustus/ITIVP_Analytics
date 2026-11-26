# Используем легкий образ Node.js
FROM node:22-alpine

# Устанавливаем рабочую директорию
WORKDIR /app

# Копируем только package.json, чтобы использовать кэш Docker
COPY package*.json ./

# Устанавливаем зависимости
RUN npm install

# Копируем весь остальной код
COPY . .

# Открываем порт (у тебя сервер на 5500)
EXPOSE 5500

# Команда запуска
CMD ["node", "server.js"]