import React, { useState } from 'react';
import { compareImages } from '../utils/imageCompare';

/**
 * Converts any IPFS reference to a public gateway URL.
 * Mirrors the same helper in App.jsx so Verify can work standalone.
 */
function ipfsToGatewayUrl(raw) {
  if (!raw || !raw.trim()) return '';
  const trimmed = raw.trim();

  // Already a gateway URL — extract CID and normalise
  const gatewayMatch = trimmed.match(/\/ipfs\/([a-zA-Z0-9]+)/);
  if (gatewayMatch) return `https://ipfs.io/ipfs/${gatewayMatch[1]}`;

  // ipfs:// scheme
  if (trimmed.startsWith('ipfs://')) {
    const cid = trimmed.replace('ipfs://', '').split('/')[0];
    return `https://ipfs.io/ipfs/${cid}`;
  }

  // Bare CID (v0 = Qm..., v1 = bafy... / bafk... etc.)
  if (/^(Qm[1-9A-HJ-NP-Za-km-z]{44,}|b[a-z2-7]{58,})$/.test(trimmed)) {
    return `https://ipfs.io/ipfs/${trimmed}`;
  }

  return '';
}

function VerifyPartForm({ parts, verifyForm, setVerifyForm }) {
  const [error, setError]         = useState('');
  const [result, setResult]       = useState(null);
  const [ipfsError, setIpfsError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [verifying, setVerifying] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setVerifyForm((prev) => ({ ...prev, [name]: value }));
    setResult(null);
    setError('');

    if (name === 'ipfsLink') {
      const url = ipfsToGatewayUrl(value);
      setPreviewUrl(url);
      setIpfsError(
        value.trim() && !url
          ? 'Invalid IPFS link or CID. Use a CID, ipfs:// URI, or a gateway URL.'
          : ''
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    if (!verifyForm.partCode || !verifyForm.barcodeHash) {
      setError('Please enter Part Code and Barcode Hash.');
      return;
    }

    const gatewayUrl = ipfsToGatewayUrl(verifyForm.ipfsLink || '');
    if (!gatewayUrl) {
      setError('Please enter a valid IPFS link or CID for the product image.');
      return;
    }

    // Step 1 — find by part code
    const foundByCode = parts.find((p) => p.partCode === verifyForm.partCode);
    if (!foundByCode) {
      setResult({ status: 'fake', reason: 'Product code not found in the registry.' });
      return;
    }

    // Step 2 — check hash
    if (foundByCode.hash !== verifyForm.barcodeHash) {
      setResult({ status: 'fake', reason: 'Hash does not match the registered product.' });
      return;
    }

    // Step 3 — compare images via IPFS
    if (!foundByCode.imageUrl) {
      setError('No reference image is registered for this part.');
      return;
    }

    setVerifying(true);
    try {
      const isGenuine = await compareImages(foundByCode.imageUrl, gatewayUrl);
      if (isGenuine) {
        setResult({ status: 'genuine', part: foundByCode });
      } else {
        setResult({
          status: 'fake-image',
          reason: 'IPFS image does not match the registered product image.',
        });
      }
    } catch {
      setError('Image comparison failed. Check the IPFS link and try again.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} autoComplete="off" style={{ width: '100%' }}>

      {/* Part Code */}
      <input
        className="input"
        name="partCode"
        placeholder="Enter Part Code"
        value={verifyForm.partCode}
        onChange={handleChange}
      />

      {/* Barcode / SHA-256 Hash */}
      <input
        className="input"
        name="barcodeHash"
        placeholder="Enter Barcode Hash (SHA-256)"
        value={verifyForm.barcodeHash}
        onChange={handleChange}
      />

      {/* ── IPFS Image Link ── */}
      <div className="ipfs-field-group">
        <label className="upload-label">🔗 IPFS Image Link</label>
        <input
          className={`input ipfs-input${
            ipfsError  ? ' ipfs-input--error' :
            previewUrl ? ' ipfs-input--valid' : ''
          }`}
          name="ipfsLink"
          placeholder="Paste CID, ipfs://..., or gateway URL"
          value={verifyForm.ipfsLink || ''}
          onChange={handleChange}
          spellCheck={false}
          autoCorrect="off"
        />
        <div className="ipfs-hint">
          Accepted: bare CID &nbsp;·&nbsp;{' '}
          <code>ipfs://Qm...</code> &nbsp;·&nbsp;{' '}
          <code>https://ipfs.io/ipfs/Qm...</code>
        </div>

        {ipfsError && (
          <div className="ipfs-error-msg">⚠️ {ipfsError}</div>
        )}

        {previewUrl && !ipfsError && (
          <div className="ipfs-preview-wrap">
            <div className="ipfs-preview-label">Preview (fetched from IPFS)</div>
            <img
              src={previewUrl}
              alt="IPFS preview"
              className="ipfs-preview-img"
              onError={(e) => {
                e.target.style.display = 'none';
                e.target.nextSibling.style.display = 'block';
              }}
            />
            <div className="ipfs-preview-broken" style={{ display: 'none' }}>
              ⚠️ Could not load image — check your CID or try a different gateway.
            </div>
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ipfs-open-link"
            >
              Open in browser ↗
            </a>
          </div>
        )}
      </div>

      {/* Submit */}
      <button className="button" type="submit" disabled={verifying}>
        {verifying ? '🔍 Verifying…' : 'Verify'}
      </button>

      {/* Error */}
      {error && (
        <div className="status danger" style={{ marginTop: '1rem' }}>
          {error}
        </div>
      )}

      {/* Genuine result */}
      {result?.status === 'genuine' && (
        <div className="status success" style={{ marginTop: '1.2rem' }}>
          ✅ Product is <b>Genuine</b>!<br />
          <span style={{ fontSize: '0.97rem', color: '#555' }}>
            {result.part.partName} ({result.part.applianceType})<br />
            Manufacturer: {result.part.manufacturer}
          </span>
          {result.part.imageUrl && (
            <div style={{ marginTop: '0.8rem' }}>
              <img
                src={result.part.imageUrl}
                alt="Registered product"
                style={{
                  maxWidth: '100%',
                  maxHeight: 140,
                  borderRadius: 8,
                  border: '2px solid #86efac',
                  objectFit: 'contain',
                }}
              />
              <div style={{ fontSize: '0.8rem', color: '#16a34a', marginTop: 4 }}>
                Registered IPFS image
              </div>
            </div>
          )}
        </div>
      )}

      {/* Fake / not found result */}
      {result && (result.status === 'fake-image' || result.status === 'fake') && (
        <div className="status danger" style={{ marginTop: '1.2rem' }}>
          ❌ Product is <b>Fake</b> or not found!<br />
          <span style={{ color: '#d00', fontWeight: 500, fontSize: '1rem' }}>
            Reason: {result.reason}
          </span>
        </div>
      )}
    </form>
  );
}

export default VerifyPartForm;
