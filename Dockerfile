# 1. Use official Node.js image
FROM node:20-alpine

# 2. Set working directory inside container
WORKDIR /app

# 3. Copy package files first (for caching)
COPY package*.json ./

# 4. Install dependencies
# ⚠️ dev script usually needs devDependencies
RUN npm install

# 5. Copy rest of the app
COPY . .

# 6. Expose app port
EXPOSE 5000

# 7. Start the app
CMD ["npm", "run", "dev"]
