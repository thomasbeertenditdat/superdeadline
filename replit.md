# Superdeadline

## Overview

Superdeadline is a mobile task management app that transforms chaotic to-do inputs into organized, deadline-driven tasks. The core philosophy is "say it once, I'll follow up intelligently until it's done." Unlike traditional todo apps that require manual organization, Superdeadline uses AI to interpret messy, conversational input and automatically assigns deadlines and creates smart reminder plans.

The app is built as an Expo React Native application with an Express backend, designed for cross-platform deployment (iOS, Android, web).

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: Expo SDK 54 with React Native 0.81, using the new architecture
- **Navigation**: React Navigation with a hybrid structure:
  - Bottom tab navigator for main screens (Input, Work, Settings)
  - Native stack navigator for detail screens (TaskDetail)
- **State Management**: TanStack React Query for server state, local component state for UI
- **Local Storage**: AsyncStorage for offline task persistence and chat history
- **Styling**: Custom theming system with light/dark mode support via `useTheme` hook
- **Animations**: React Native Reanimated for performant UI animations

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **API Design**: RESTful endpoints under `/api/*`
- **AI Integration**: OpenAI API (via Replit AI Integrations) for natural language task parsing
- **Task Parsing**: The `/api/parse-task` endpoint converts messy user input into structured task objects with automatic deadline assignment

### Data Storage
- **Database**: PostgreSQL with Drizzle ORM
- **Schema**: Located in `shared/schema.ts` with models for users, conversations, and messages
- **Client-side**: AsyncStorage for offline-first task and message persistence
- **Migration**: Drizzle Kit for database schema management

### Key Design Patterns
- **Chat-first Input**: Users capture tasks through a conversational interface, not forms
- **Automatic Deadline Assignment**: AI interprets time references or assigns 7-day defaults
- **Urgency-based Organization**: Tasks are automatically categorized as overdue, due soon, later, or done
- **Path Aliases**: `@/` maps to `./client`, `@shared/` maps to `./shared` for clean imports

### Voice Mode
- **Audio Recording**: Uses expo-audio for microphone input with permission handling
- **Transcription**: Backend `/api/voice/transcribe` endpoint uses OpenAI Whisper API
- **UI Flow**: VoiceModeModal manages idle/listening/processing/error states with animated feedback
- **Integration**: Transcribed text flows through existing chat pipeline for task creation

### Screen Structure
1. **Input Screen**: Chat interface for task capture with AI processing, includes Voice Mode button
2. **Work Screen**: Segmented task list filtered by urgency level
3. **Settings Screen**: Check-in time configuration and account management
4. **Task Detail Screen**: Full task view with snooze and completion actions

## External Dependencies

### AI Services
- **OpenAI API**: Used for natural language processing to extract tasks from messy user input
  - Configured via `AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL`
  - Model: `gpt-4o-mini` for task parsing

### Database
- **PostgreSQL**: Primary data store, configured via `DATABASE_URL` environment variable

### Key NPM Packages
- `expo` and related packages for cross-platform mobile development
- `drizzle-orm` and `drizzle-zod` for type-safe database operations
- `@tanstack/react-query` for data fetching and caching
- `react-native-reanimated` for animations
- `react-native-keyboard-controller` for keyboard-aware layouts
- `expo-haptics` for tactile feedback on interactions

### Environment Variables Required
- `DATABASE_URL`: PostgreSQL connection string
- `AI_INTEGRATIONS_OPENAI_API_KEY`: OpenAI API key
- `AI_INTEGRATIONS_OPENAI_BASE_URL`: OpenAI API base URL
- `EXPO_PUBLIC_DOMAIN`: Public domain for API requests from mobile client