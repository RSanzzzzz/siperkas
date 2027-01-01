const sharp = require('sharp');

async function createSplash() {
  const size = 2732;
  const logoSize = 1700;

  const logo = await sharp('assets/icon.png')
    .resize(logoSize, logoSize, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 0 }
    })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 }
    }
  })
    .composite([{
      input: logo,
      gravity: 'centre'
    }])
    .png()
    .toFile('assets/splash.png');

  console.log('Splash screen berhasil dibuat!');
}

createSplash().catch(console.error);
