// Dynamiczna konfiguracja: przy budowaniu wersji web pod podkatalog (GitHub Pages)
// ustaw EXPO_BASE_URL, np. EXPO_BASE_URL=/dieta-mecenasa. Telefon i lokalny komputer – bez zmian.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
