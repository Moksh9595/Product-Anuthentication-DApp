import React, { useState } from 'react';
import VerifyPartForm from './components/VerifyPartForm';
import ErrorBoundary from './components/ErrorBoundary';
import MetaMaskConnect from './components/MetaMaskConnect';
import './App.css';

import { sha256 } from './utils/hash';
import logo from './assets/Service_centerDapp.logo-removebg-preview.png';

const APPLIANCE_TYPES = [
  'Washing Machine',
  'Refrigerator',
  'Microwave',
  'Air Conditioner',
  'Dishwasher',
  'Television',
  'Other',
];




function App() {
  const [page, setPage] = useState('connect');
  const [account, setAccount] = useState(null);
  const [parts, setParts] = useState([]);
  const [form, setForm] = useState({
    partName: '',
    applianceType: APPLIANCE_TYPES[0],
    partCode: '',
    manufacturer: '',
    ipfsLink: ''
  });
  const [lastHash, setLastHash] = useState('');
  const [verifyForm, setVerifyForm] = useState({
    partCode: '',
    barcodeHash: '',
    ipfsLink: ''
  });
  const [ipfsPreviewUrl, setIpfsPreviewUrl] = useState('');
  const [ipfsError, setIpfsError] = useState('');
  const [showFormError, setShowFormError] = useState(false);



  function navButton(label, targetPage) {
    if (targetPage === 'connect' && account) return null;
    return (
      <button
        className={`nav-button${page === targetPage ? ' active' : ''}`}
        onClick={() => {
          if (targetPage === 'connect' && account) return;
          setPage(targetPage);
        }}
        style={{
          padding: '0.5rem 1.2rem',
          borderRadius: 6,
          border: 'none',
          background: page === targetPage ? '#007bff' : '#eee',
          color: page === targetPage ? '#fff' : '#333',
          fontWeight: 600,
          cursor: 'pointer',
          fontSize: '1rem',
          transition: 'background 0.2s'
        }}
      >
        {label}
      </button>
    );
  }


  /**
   * Converts any IPFS reference to a public gateway URL.
   * Accepts:
   *   - Bare CID:          QmXxx...  or  bafyXxx...
   *   - ipfs:// URI:       ipfs://QmXxx...
   *   - Any gateway URL:   https://ipfs.io/ipfs/QmXxx...
   * Returns empty string if the input is not recognisable as IPFS.
   */
  function ipfsToGatewayUrl(raw) {
    if (!raw || !raw.trim()) return '';
    const trimmed = raw.trim();

    // Already a gateway URL — extract the CID and re-build
    const gatewayMatch = trimmed.match(/\/ipfs\/([a-zA-Z0-9]+)/);
    if (gatewayMatch) {
      return `https://ipfs.io/ipfs/${gatewayMatch[1]}`;
    }

    // ipfs:// scheme
    if (trimmed.startsWith('ipfs://')) {
      const cid = trimmed.replace('ipfs://', '').split('/')[0];
      return `https://ipfs.io/ipfs/${cid}`;
    }

    // Bare CID — v0 starts with Qm, v1 with bafy / bafk / bafr ...
    if (/^(Qm[1-9A-HJ-NP-Za-km-z]{44,}|b[a-z2-7]{58,})$/.test(trimmed)) {
      return `https://ipfs.io/ipfs/${trimmed}`;
    }

    return ''; // not recognised
  }

  function handleFormChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setShowFormError(false);

    // Live IPFS preview
    if (name === 'ipfsLink') {
      const url = ipfsToGatewayUrl(value);
      setIpfsPreviewUrl(url);
      setIpfsError(value.trim() && !url ? 'Invalid IPFS link or CID. Use a CID, ipfs:// URI, or a gateway URL.' : '');
    }
  }

  async function handleAddPart(e) {
    e.preventDefault();
    setShowFormError(false);
    setLastHash('');

    const gatewayUrl = ipfsToGatewayUrl(form.ipfsLink);

    if (!form.partName || !form.applianceType || !form.partCode || !form.manufacturer || !gatewayUrl) {
      setShowFormError(true);
      return;
    }
    try {
      const hashInput = form.partCode + form.manufacturer + form.partName;
      const hash = await sha256(hashInput);
      const newPart = { ...form, imageUrl: gatewayUrl, hash, isRegistered: true };
      setParts((prev) => [...prev, newPart]);
      setLastHash(hash);
      setForm({
        partName: '',
        applianceType: APPLIANCE_TYPES[0],
        partCode: '',
        manufacturer: '',
        ipfsLink: ''
      });
      setIpfsPreviewUrl('');
      setIpfsError('');
    } catch (err) {
      setShowFormError(true);
      console.error('Error adding part:', err);
    }
  }

  // Utility for copying hash to clipboard
  function copyToClipboard(text) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
  }

  return (
    <ErrorBoundary>
      <div className="app-container">
        <div className="branding" style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 18 }}>
          <img src={logo} alt="Service Center DApp" style={{ width: 68, height: 68, objectFit: 'contain' }} />
          <div>
            <div className="header">Service Center DApp</div>
            <div className="sub-header">Verify authenticity of appliance parts</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
          {navButton('Connect Wallet', 'connect')}
          <span style={{ width: 2, background: '#eee', borderRadius: 2, margin: '0 0.5rem' }} />
          {navButton('Verify Part', 'verify')}
          {navButton('Add Part', 'add')}
          {navButton('Added Products', 'added')}
        </div>

        {/* ── Connect page ── */}
        {page === 'connect' && (
          <div className="card">
            <MetaMaskConnect onConnect={setAccount} />
          </div>
        )}

        {/* ── Verify page ── */}
        {page === 'verify' && (
          <div className="card">
            <VerifyPartForm
              parts={parts}
              verifyForm={verifyForm}
              setVerifyForm={setVerifyForm}
            />
          </div>
        )}

        {/* ── Add Part page ── */}
        {page === 'add' && account && (
          <div className="card form-card">
            <h2>Add Part</h2>
            <form onSubmit={handleAddPart} autoComplete="off">
              <input
                className="input"
                name="partName"
                placeholder="Part Name"
                value={form.partName}
                onChange={handleFormChange}
              />
              <select
                className="input"
                name="applianceType"
                value={form.applianceType}
                onChange={handleFormChange}
              >
                {APPLIANCE_TYPES.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              <input
                className="input"
                name="manufacturer"
                placeholder="Manufacturer"
                value={form.manufacturer}
                onChange={handleFormChange}
              />
              <input
                className="input"
                name="partCode"
                placeholder="Part Code"
                value={form.partCode}
                onChange={handleFormChange}
              />
              {/* ── IPFS Image Link ── */}
              <div className="ipfs-field-group">
                <label className="upload-label">
                  🔗 IPFS Image Link
                </label>
                <input
                  className={`input ipfs-input${ipfsError ? ' ipfs-input--error' : ipfsPreviewUrl ? ' ipfs-input--valid' : ''}`}
                  name="ipfsLink"
                  placeholder="Paste CID, ipfs://..., or gateway URL"
                  value={form.ipfsLink}
                  onChange={handleFormChange}
                  spellCheck={false}
                  autoCorrect="off"
                />
                {/* Format hint */}
                <div className="ipfs-hint">
                  Accepted: bare CID &nbsp;·&nbsp; <code>ipfs://Qm...</code> &nbsp;·&nbsp; <code>https://ipfs.io/ipfs/Qm...</code>
                </div>
                {/* Validation error */}
                {ipfsError && (
                  <div className="ipfs-error-msg">⚠️ {ipfsError}</div>
                )}
                {/* Live preview */}
                {ipfsPreviewUrl && !ipfsError && (
                  <div className="ipfs-preview-wrap">
                    <div className="ipfs-preview-label">Preview (fetched from IPFS)</div>
                    <img
                      src={ipfsPreviewUrl}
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
                      href={ipfsPreviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ipfs-open-link"
                    >
                      Open in browser ↗
                    </a>
                  </div>
                )}
              </div>
              <button className="button" type="submit">Add Part</button>
              {showFormError && (
                <div className="status danger" style={{ marginTop: '0.8rem' }}>
                  Please fill all fields and enter a valid IPFS link.
                </div>
              )}
              {lastHash && (
                <div style={{ marginTop: '1rem', fontWeight: 600, color: '#6c47ff', fontSize: '0.95rem', wordBreak: 'break-all' }}>
                  ✅ Product hash: <span style={{ fontFamily: 'monospace' }}>{lastHash}</span>
                </div>
              )}
            </form>
          </div>
        )}

        {/* ── Added Products page ── */}
        {page === 'added' && account && (
          <div className="card wide form-card">
            <h2 style={{ marginTop: 0 }}>Added Products</h2>
            {parts.length === 0 ? (
              <div style={{ color: '#aaa' }}>No products added yet.</div>
            ) : (
              <div className="products-table-container" style={{ maxHeight: 360, overflowY: 'auto', overflowX: 'auto' }}>
                <table className="products-table">
                  <thead>
                    <tr>
                      <th>Image</th>
                      <th>Part Name</th>
                      <th>Type</th>
                      <th>Manufacturer</th>
                      <th>Code</th>
                      <th>Product Hash</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parts.map((p, idx) => (
                      <tr key={p.partCode + idx}>
                        <td>
                          {p.imageUrl ? (
                            <a href={p.imageUrl} target="_blank" rel="noopener noreferrer" title="View on IPFS">
                              <img
                                src={p.imageUrl}
                                alt="part"
                                style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6, border: '1px solid #eee', display: 'block' }}
                                onError={(e) => { e.target.style.display='none'; }}
                              />
                            </a>
                          ) : (
                            <span style={{ color: '#bbb' }}>No Image</span>
                          )}
                        </td>
                        <td>{p.partName}</td>
                        <td>{p.applianceType}</td>
                        <td>{p.manufacturer}</td>
                        <td>{p.partCode}</td>
                        <td style={{ fontFamily: 'monospace', fontSize: '0.93rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                          {p.hash}
                          <button
                            title="Copy hash"
                            style={{ marginLeft: 4, padding: '2px 7px', fontSize: 13, borderRadius: 4, border: '1px solid #ccc', background: '#f7f7f7', cursor: 'pointer' }}
                            onClick={() => copyToClipboard(p.hash)}
                          >
                            📋
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
        <footer style={{ marginTop: 'auto', color: '#aaa', fontSize: '0.95rem', textAlign: 'center', padding: '2rem 0 0 0' }}>
          &copy; {new Date().getFullYear()} Service Center DApp. Powered by Blockchain.
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default App;
