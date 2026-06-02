import './MetaMaskConnect.css';
import React, { useState, useEffect, useCallback } from 'react';

const MetaMaskIcon = () => (
  <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" width="28" height="28" style={{ flexShrink: 0 }}>
    <g>
      <polygon fill="#E17726" points="37.5,2.5 21.7,13.1 24.7,7.1"/>
      <polygon fill="#E27625" points="2.5,2.5 15.2,7.2 18.1,13.2"/>
      <polygon fill="#E27625" points="32.6,29.2 27.7,36.5 36.2,38.8 38.7,29.4"/>
      <polygon fill="#E27625" points="1.3,29.4 3.8,38.8 12.3,36.5 7.4,29.2"/>
      <polygon fill="#763E1A" points="17.7,17.1 17,22.7 22.9,22.7 22.2,17.1"/>
      <polygon fill="#763E1A" points="12.4,36.5 17.1,34.2 17.5,31.2 12.4,32.2"/>
      <polygon fill="#763E1A" points="27.6,36.5 22.9,34.2 22.5,31.2 27.6,32.2"/>
      <polygon fill="#F6851B" points="22.7,28.2 22.9,34.2 27.6,36.5 27.5,32.2"/>
      <polygon fill="#F6851B" points="12.4,32.2 12.3,36.5 17,34.2 17.2,28.2"/>
    </g>
  </svg>
);

/**
 * Returns true if MetaMask is available in the current browser context.
 * Handles edge cases where window.ethereum may be a multi-provider array.
 */
function detectMetaMask() {
  if (typeof window === 'undefined') return false;

  // Standard injection
  if (window.ethereum?.isMetaMask) return true;

  // EIP-6963 / multi-provider scenario: some wallets expose window.ethereum.providers
  if (Array.isArray(window.ethereum?.providers)) {
    return window.ethereum.providers.some((p) => p?.isMetaMask);
  }

  return false;
}

/**
 * Returns the MetaMask provider object even in multi-provider environments.
 */
function getMetaMaskProvider() {
  if (window.ethereum?.isMetaMask) return window.ethereum;

  if (Array.isArray(window.ethereum?.providers)) {
    return window.ethereum.providers.find((p) => p?.isMetaMask) ?? null;
  }

  return null;
}

const MetaMaskConnect = ({ onConnect }) => {
  const [account, setAccount] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [metaMaskAvailable, setMetaMaskAvailable] = useState(false);


  useEffect(() => {
    const check = () => setMetaMaskAvailable(detectMetaMask());

    // Immediate check
    check();

    // Deferred check – MetaMask can sometimes inject after first render
    const timer = setTimeout(check, 500);

    // Listen for EIP-6963 announcements (modern multi-wallet standard)
    const handleAnnounce = () => check();
    window.addEventListener('eip6963:announceProvider', handleAnnounce);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('eip6963:announceProvider', handleAnnounce);
    };
  }, []);

  // ─── Sync already-connected account on mount ──────────────────────────────
  useEffect(() => {
    const provider = getMetaMaskProvider();
    if (!provider) return;

    // Silently fetch already-granted accounts (no prompt)
    provider
      .request({ method: 'eth_accounts' })
      .then((accounts) => {
        if (accounts.length > 0) {
          setAccount(accounts[0]);
          if (onConnect) onConnect(accounts[0]);
        }
      })
      .catch(() => {});

    // React to account switches / disconnects
    const handleAccountsChanged = (accounts) => {
      const next = accounts.length > 0 ? accounts[0] : null;
      setAccount(next);
      if (onConnect) onConnect(next);
    };

    provider.on('accountsChanged', handleAccountsChanged);

    return () => {
      provider.removeListener?.('accountsChanged', handleAccountsChanged);
    };
  }, [metaMaskAvailable, onConnect]);

  // ─── Connect ──────────────────────────────────────────────────────────────
  const connectWallet = useCallback(async () => {
    setError('');
    setLoading(true);

    const provider = getMetaMaskProvider();

    if (!provider) {
      setError('MetaMask is not installed. Please install the MetaMask browser extension and reload this page.');
      setLoading(false);
      return;
    }

    try {
      const accounts = await provider.request({ method: 'eth_requestAccounts' });
      const connectedAccount = accounts[0];
      setAccount(connectedAccount);
      setError('');
      if (onConnect) onConnect(connectedAccount);
    } catch (err) {
      if (err.code === 4001) {
        // User rejected
        setError('Connection rejected. Please approve the MetaMask request to continue.');
      } else if (err.code === -32002) {
        // Request already pending
        setError('A connection request is already pending. Please open MetaMask and approve it.');
      } else {
        setError(`Connection failed: ${err.message || 'Unknown error'}`);
      }
      console.error('MetaMask connection error:', err);
    } finally {
      setLoading(false);
    }
  }, [onConnect]);

  // ─── Disconnect (local state only – MetaMask doesn't support programmatic disconnect) ──
  const disconnectWallet = useCallback(() => {
    setAccount(null);
    setError('');
    if (onConnect) onConnect(null);
  }, [onConnect]);

  // ─── Render: Connected ────────────────────────────────────────────────────
  if (account) {
    return (
      <div className="metamask-connect-container">
        <div className="mm-connected-card">
          <div className="mm-connected-header">
            <div className="mm-status-dot" />
            <span className="mm-connected-label">Wallet Connected</span>
          </div>
          <div className="mm-account-chip">
            <MetaMaskIcon />
            <span className="mm-account-address">
              {account.slice(0, 8)}…{account.slice(-6)}
            </span>
          </div>
          <button
            className="mm-disconnect-btn"
            onClick={disconnectWallet}
          >
            Disconnect
          </button>
        </div>
      </div>
    );
  }

  // ─── Render: Not connected ────────────────────────────────────────────────
  return (
    <div className="metamask-connect-container">
      <div className="mm-connect-card">
        <div className="mm-card-icon">
          <MetaMaskIcon />
        </div>
        <h3 className="mm-card-title">Connect your Wallet</h3>
        <p className="mm-card-desc">
          Connect MetaMask to add and verify appliance parts on the blockchain.
        </p>

        {metaMaskAvailable ? (
          <button
            className="metamask-btn"
            onClick={connectWallet}
            disabled={loading}
          >
            {loading ? (
              <span className="mm-spinner" />
            ) : (
              <MetaMaskIcon />
            )}
            {loading ? 'Connecting…' : 'Connect MetaMask'}
          </button>
        ) : (
          <div className="mm-not-detected">
            <div className="mm-warning-badge">⚠️ MetaMask Not Detected</div>
            <p className="mm-install-hint">
              MetaMask extension is not installed in this browser.<br />
              Please install it, then reload the page.
            </p>
            <a
              href="https://metamask.io/download/"
              target="_blank"
              rel="noopener noreferrer"
              className="mm-install-btn"
            >
              Install MetaMask →
            </a>
            <button
              className="mm-retry-btn"
              onClick={() => setMetaMaskAvailable(detectMetaMask())}
            >
              🔄 I've installed it – Retry
            </button>
          </div>
        )}

        {error && (
          <div className="mm-error-box" role="alert">
            <span className="mm-error-icon">❌</span>
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default MetaMaskConnect;
