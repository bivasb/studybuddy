# StudyBuddy IB

**Practice IB Business Management with interactive flashcards and AI-generated questions.**

For ib students and education developers.

## How it works

```text
Choose topic → practice MCQs → review hints
```

> Independent study aid; generated questions require review.

An interactive flashcard quiz application designed for IB Business Management exam preparation with AI-powered question generation.

## Features

- 📚 **Quiz Mode**: Practice with MCQ flashcards across 5 topics
- ➕ **Add Questions**: Create custom questions for any topic
- 🤖 **AI Generation**: Generate questions using Anthropic's Claude API
- 🗑️ **Delete Questions**: Remove unwanted questions from the database
- 📱 **Responsive Design**: Works seamlessly on desktop and mobile
- 💾 **Persistent Storage**: Questions saved to JSON database
- 🌙 **Dark Theme**: Easy on the eyes during long study sessions

## Topics Included

- Operations Management
- Marketing
- Human Resource Management
- Finance
- Accounts

Each topic includes 15 pre-loaded IB-relevant MCQs with hints.

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Google OAuth

1. Go to the [Google Cloud Console](https://console.developers.google.com/)
2. Create a new project or select an existing one
3. Enable the Google+ API
4. Go to "Credentials" and create an OAuth 2.0 Client ID
5. Add `http://localhost:8100` to authorized origins
6. Add `http://localhost:8100/auth/google/callback` to authorized redirect URIs

### 

⏺ Google Cloud Console typically just shows "OAuth Client ID" or "OAuth client ID" in the
  current interface. This is the same thing - "OAuth 2.0" and "OAuth" refer to the
  same authentication protocol.

  You should proceed with creating the "OAuth Client ID" you see in the Google
  Cloud Console - it's the correct credential type for this application.
  
  You need to configure the
  OAuth consent screen before creating the client ID. Here's what to do:

  1. In Google Cloud Console, go to "OAuth consent screen" (it should be in the
  left sidebar under "APIs & Services")
  2. Choose "External" user type (unless you have a Google Workspace account)
  3. Fill in the required fields:
    - App name: "StudyBuddy IB" or similar
    - User support email: your email
    - Developer contact email: your email
  4. You can leave most other fields blank for testing
  5. Save and continue through the scopes and test users screens
  6. Then go back to "Credentials" to create your OAuth Client ID

  The consent screen is what users see when they authorize your app to access their
   Google account.

Now you can go back to "Credentials" and create your OAuth Client ID. When
   creating it:

  1. Choose "Web application" as the application type
  2. Add these to "Authorized JavaScript origins":
    - http://localhost:8100
  3. Add these to "Authorized redirect URIs":
    - http://localhost:8100/auth/google/callback

  After creating it, you'll get a Client ID and Client Secret that you'll need to
  add to your .env file.

> I'm planning on hosting thois on EC2 with studybuddy.bbiswas.com pointing to the 
  instance

⏺ In that case, you'll need to update the OAuth configuration for production:

  1. In your OAuth Client ID settings, add these additional authorized origins:
    - https://studybuddy.bbiswas.com (use HTTPS for production)
    - Keep http://localhost:8100 for local development
  2. Add these additional authorized redirect URIs:
    - https://studybuddy.bbiswas.com/auth/google/callback
    - Keep http://localhost:8100/auth/google/callback for local development
  3. Make sure your EC2 instance will serve the app over HTTPS (you'll need an SSL
  certificate)
  4. Update your .env file on EC2 to use the production domain

  You can have both local and production URLs configured simultaneously, so you can
   develop locally and deploy to production with the same OAuth client.

> I'm not seeing the session secret

⏺ The session secret isn't something you get from Google - you need to generate it
  yourself. It's a random string used to secure user sessions.

  You can create one by running this command in your terminal:

  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

  Or just use any long, random string like:
  SESSION_SECRET=your_super_secret_random_string_here_make_it_long_and_random

  Add this to your .env file along with your Google OAuth credentials. The session
  secret should be different for development and production environments.

###

### 3. Configure Environment Variables

1. Create a `.env` file in the project root
2. Copy contents from `.env.example`
3. Add your credentials:

```env
# Google OAuth (Required)
GOOGLE_CLIENT_ID=your_google_client_id_here.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret_here
SESSION_SECRET=your_random_session_secret_here

# Anthropic API (Optional - for AI generation)
ANTHROPIC_API_KEY=your_api_key_here
```

**Get your keys:**
- Google OAuth: [Google Cloud Console](https://console.developers.google.com/)
- Anthropic API: [Anthropic Console](https://console.anthropic.com/settings/keys)

### 4. Run the Application

```bash
npm start
```

Open your browser and navigate to `http://localhost:3000`

## Usage

### Taking a Quiz
1. Click "Take Quiz" on the landing page
2. Select a topic or search using autocomplete
3. Answer questions by clicking choice buttons
4. Click "View answer" to reveal the correct answer
5. Use the × button to delete any question

### Adding Questions
1. Click "Add Questions" on the landing page
2. Select the topic for your question
3. Either:
   - Manually enter question details, OR
   - Click "Generate Question with AI" for automatic generation
4. Fill in all required fields:
   - Question text
   - 2-4 answer choices
   - Select the correct answer
   - Add a helpful hint
5. Click "Save Question"

## Technical Stack

- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Backend**: Node.js, Express.js
- **Storage**: JSON file database
- **AI**: Anthropic Claude API (Haiku model)

## Data Persistence

- **With Server**: Questions are permanently saved to `flashcards.json`
- **Without Server**: Questions are saved to browser's localStorage
- **Fallback**: Automatic detection and switching between storage methods

## Development

### Run in Development Mode

```bash
npm run dev
```

Uses nodemon for automatic server restarts on file changes.

### Project Structure

```
flashcards/
├── index.html          # Main application file
├── flashcards.json     # Question database
├── server.js           # Express server with API endpoints
├── package.json        # Node dependencies
├── .env.example        # Environment variables template
└── .gitignore          # Git ignore rules
```

## API Endpoints

- `GET /api/flashcards` - Retrieve all flashcards
- `POST /api/flashcards/:topic` - Add new question to topic
- `DELETE /api/flashcards/:topic/:index` - Delete specific question
- `POST /api/generate-question` - Generate AI question

## Contributing

Feel free to add more topics and questions to help fellow IB students!

## License

MIT

---

Explore more AI and engineering projects on [Bibhash Biswas's GitHub profile](https://github.com/bivasb).
