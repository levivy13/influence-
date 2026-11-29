/* Snapchat Spotlight : Snapchat ne propose pas d'API publique pour publier.
   Le serveur prépare quand même la variante et la légende ; la publication se fait à la main. */
module.exports = {
  id: 'snapchat',
  label: 'Snapchat Spotlight',
  manual: true,
  configured: () => true,
  async publish() {
    return { manual: true, note: 'Snapchat n’a pas d’API de publication : télécharge la variante et poste-la depuis l’appli Snapchat.' };
  },
};
