# Highzy Backend

Express TypeScript backend with routes and controller structure.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Run in development mode:
```bash
npm run dev
```

3. Build for production:
```bash
npm run build
```

4. Run production build:
```bash
npm start
```

## Project Structure

```
src/
  ├── controllers/     # Controller logic
  ├── routes/          # Route definitions
  └── index.ts         # Main application entry point
```

## API Endpoints

- `GET /` - Health check
- `GET /api/example` - Simple GET API example

## Environment Variables

Create a `.env` file in the root directory:

```
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://user:password@host:5432/database
B2_APPLICATION_KEY_ID=your_b2_key_id
B2_APPLICATION_KEY=your_b2_key
B2_BUCKET_ID=your_bucket_id
B2_BUCKET_NAME=your_bucket_name
```

**Required:**
- `DATABASE_URL` - PostgreSQL connection string
- `B2_APPLICATION_KEY_ID` - Backblaze B2 application key ID
- `B2_APPLICATION_KEY` - Backblaze B2 application key
- `B2_BUCKET_ID` or `B2_BUCKET_NAME` - At least one must be set

**Optional:**
- `PORT` - Server port (default: 5000)
- `NODE_ENV` - Environment (development/production)
- `CLOUDFLARE_TUNNEL_TOKEN` - Cloudflare Tunnel token for named tunnels (optional, uses quick tunnel if not set)

## Docker

### Production Build

Build and run the production Docker image:

```bash
# Build the image
docker build -t highzy-backend .

# Run the container
docker run -p 5000:5000 --env-file .env highzy-backend
```

Or use docker-compose:

```bash
# Make sure your .env file is configured
docker-compose up -d
```

### Development with Docker

For local development with a PostgreSQL database:

```bash
# Start PostgreSQL and backend with hot reload
docker-compose -f docker-compose.dev.yml up
```

This will:
- Start a PostgreSQL database container
- Start the backend with hot reload enabled
- Mount your local code for live updates

### Cloudflare Tunnel

The Docker setup automatically starts a Cloudflare Tunnel when the container starts. The public URL will be logged to the console.

**Quick Tunnel Mode (Default):**
- No configuration needed
- Temporary URL (changes on restart)
- URL format: `https://xxxxx.trycloudflare.com`

**Named Tunnel (Optional):**
- Set `CLOUDFLARE_TUNNEL_TOKEN` in your `.env` file
- Provides a persistent URL
- Requires Cloudflare account setup

The tunnel URL will be automatically displayed in the logs when the container starts.

### Docker Commands

```bash
# View logs (including tunnel URL)
docker-compose logs -f backend

# Stop containers
docker-compose down

# Rebuild after dependency changes
docker-compose build --no-cache
```

