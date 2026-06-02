// utils/imageCompare.js
// Compares two images by loading them from any URL (including IPFS gateways).
// Uses crossOrigin='anonymous' so canvas pixel-reads work for cross-origin images.

export async function compareImages(url1, url2) {
  return new Promise((resolve) => {
    const img1 = new window.Image();
    const img2 = new window.Image();
    let loaded = 0;
    let errored = false;

    function checkLoaded() {
      loaded++;
      if (loaded < 2) return;

      // Create canvases at a common fixed size to normalise dimensions
      const SIZE = 64; // downscale for a fast structural comparison
      const canvas1 = document.createElement('canvas');
      const canvas2 = document.createElement('canvas');
      canvas1.width = canvas2.width = SIZE;
      canvas1.height = canvas2.height = SIZE;

      const ctx1 = canvas1.getContext('2d');
      const ctx2 = canvas2.getContext('2d');
      ctx1.drawImage(img1, 0, 0, SIZE, SIZE);
      ctx2.drawImage(img2, 0, 0, SIZE, SIZE);

      const data1 = ctx1.getImageData(0, 0, SIZE, SIZE).data;
      const data2 = ctx2.getImageData(0, 0, SIZE, SIZE).data;

      // Count differing pixels (allow a small tolerance for JPEG artefacts)
      let diffPixels = 0;
      const totalPixels = SIZE * SIZE;
      for (let i = 0; i < data1.length; i += 4) {
        const dr = Math.abs(data1[i]   - data2[i]);
        const dg = Math.abs(data1[i+1] - data2[i+1]);
        const db = Math.abs(data1[i+2] - data2[i+2]);
        if (dr + dg + db > 30) diffPixels++; // tolerance per-channel sum
      }
      const similarity = 1 - diffPixels / totalPixels;
      resolve(similarity >= 0.90); // 90% similar → genuine
    }

    function handleError() {
      if (errored) return;
      errored = true;
      resolve(false);
    }

    img1.crossOrigin = 'anonymous';
    img2.crossOrigin = 'anonymous';
    img1.onload  = checkLoaded;
    img2.onload  = checkLoaded;
    img1.onerror = handleError;
    img2.onerror = handleError;
    img1.src = url1;
    img2.src = url2;
  });
}
