# StudyBuddy IB - Interactive Flashcards App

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

### 2. Configure AI (Optional)

To enable AI question generation:

1. Create a `.env` file in the project root
2. Copy contents from `.env.example`
3. Add your Anthropic API key:

```env
ANTHROPIC_API_KEY=your_api_key_here
```

Get your API key from [Anthropic Console](https://console.anthropic.com/settings/keys)

### 3. Run the Application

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