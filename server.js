const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// Endpoint to get flashcards
app.get('/api/flashcards', async (req, res) => {
  try {
    const data = await fs.readFile(path.join(__dirname, 'flashcards.json'), 'utf8');
    res.json(JSON.parse(data));
  } catch (error) {
    console.error('Error reading flashcards:', error);
    res.status(500).json({ error: 'Failed to load flashcards' });
  }
});

// Endpoint to add a new question
app.post('/api/flashcards/:topic', async (req, res) => {
  try {
    const topic = req.params.topic;
    const newQuestion = req.body;
    
    // Read current data
    const data = await fs.readFile(path.join(__dirname, 'flashcards.json'), 'utf8');
    const flashcardsData = JSON.parse(data);
    
    // Add new question to the topic
    if (!flashcardsData[topic]) {
      flashcardsData[topic] = [];
    }
    flashcardsData[topic].push(newQuestion);
    
    // Write updated data back to file
    await fs.writeFile(
      path.join(__dirname, 'flashcards.json'), 
      JSON.stringify(flashcardsData, null, 2)
    );
    
    res.json({ success: true, message: 'Question added successfully' });
  } catch (error) {
    console.error('Error adding question:', error);
    res.status(500).json({ error: 'Failed to add question' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log('Open index.html in your browser to use the app');
});