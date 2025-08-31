// Configuration file for the application
const CONFIG = {
  // Server configuration
  API_PORT: process.env.PORT || 8100,
  
  // API endpoints configuration
  API_ENDPOINTS: {
    FLASHCARDS: '/api/flashcards',
    GENERATE_QUESTION: '/api/generate-question'
  },
  
  // Frontend configuration (can be overridden via environment)
  CLIENT_CONFIG: {
    // Automatically detect API URL based on current location
    getApiUrl: function() {
      if (typeof window !== 'undefined') {
        const isLocal = window.location.hostname === 'localhost' || 
                       window.location.hostname === '127.0.0.1';
        
        if (isLocal) {
          // For local development, construct URL with current hostname
          const port = this.API_PORT || 8100;
          return `http://${window.location.hostname}:${port}`;
        } else {
          // For production, use relative URLs (same origin)
          return '';
        }
      }
      return '';
    }
  }
};

// Export for Node.js environment
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CONFIG;
}