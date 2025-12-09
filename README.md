# Eduscan

React Native mobile app with a Node.js backend.

## Features

- React Native mobile app
- JWT auth
- Notes
- Q&A system
- User profiles
- UI with gradients

## Tech Stack

### Frontend

- React Native + Expo
- React Navigation
- AsyncStorage
- Linear Gradient

### Backend

- Node.js + Express
- LowDB
- JWT auth
- bcryptjs
- CORS

## Quick Start

### Prerequisites

- Node.js v16+
- npm or yarn
- Expo CLI

### Development Setup

#### Quick Setup

```bash
# macOS/Linux
./start-dev.sh

# Windows
start-dev.bat
```

#### Manual Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the app:

   ```bash
   npm start
   ```

   Connects to backend at `https://eduscan-backend-fl27.onrender.com`

## Test Login

- Email: demo@example.com
- Password: password123

## API Endpoints

Backend: `https://eduscan-backend-fl27.onrender.com`

### Auth

- `POST /auth/login` - Login

### Notes

- `GET /notes` - Get notes (auth required)
- `POST /notes` - Create note (auth required)
- `PUT /notes/:id` - Update note (auth required)
- `DELETE /notes/:id` - Delete note (auth required)

### Questions

- `GET /questions` - Get all questions
- `GET /questions/:id` - Get question
- `POST /questions` - Create question (auth required)
- `POST /questions/:id/answers` - Add answer (auth required)

### Profile

- `GET /profile` - Get profile (auth required)
- `PUT /profile` - Update profile (auth required)

## Project Structure

```
Eduscan-Frontend/
├── src/
│   ├── components/
│   ├── navigation/
│   ├── screens/
│   ├── services/
│   └── utils/
├── assets/
└── android/
```

## Notes

- Backend URL: `https://eduscan-backend-fl27.onrender.com`
- Frontend connects via API service
- Auth tokens stored in AsyncStorage

## Backend

Deployed on Render: https://eduscan-backend-fl27.onrender.com

Frontend uses this by default.

### Auto-Deploy

If Auto-Deploy is enabled on Render, pushing to main/master will trigger a deployment. To check:

1. Go to Render dashboard
2. Select backend service
3. Check "Auto-Deploy" in Settings
4. Make sure it's connected to the right repo/branch

Deployments usually take 2-5 minutes.

## Environment Variables

Uses production backend by default. To override, create `.env`:

```env
EXPO_PUBLIC_API_URL=https://eduscan-backend-fl27.onrender.com
```

Restart Expo server after changing `.env`.

## Contributing

1. Fork the repo
2. Create a branch
3. Make changes
4. Test
5. Submit PR

## License

Educational purposes only.
