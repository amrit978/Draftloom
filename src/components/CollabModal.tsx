import { useState } from 'react';
import { Shield, Users } from 'lucide-react';
import {
  createLanInvite,
  parseLanInvite,
  type CollabInvite,
} from '../core/collab/lanCollab';
import { useAppStore } from '../store/useAppStore';
import { Modal } from './ui/Modal';

export function CollabModal() {
  const { activeModal, closeModal } = useAppStore();
  const open = activeModal === 'collab';

  const [invite, setInvite] = useState<CollabInvite | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [joined, setJoined] = useState<CollabInvite | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <Modal
      open={open}
      onClose={closeModal}
      title="Optional LAN collaboration"
      description="Create an AES-GCM encrypted LAN invite code or join a peer session. Single-user offline mode always works without a session."
      widthClass="max-w-lg"
    >
      <div className="space-y-4 text-xs">
        <div className="dl-card p-3 space-y-2">
          <div className="font-semibold flex items-center gap-1.5">
            <Users size={14} aria-hidden="true" />
            Host a local session
          </div>
          <p style={{ color: 'var(--ink-muted)' }}>
            Generates a random 256-bit AES-GCM key embedded in a shareable LAN invite code.
            No cloud server or account is used.
          </p>
          <button
            type="button"
            className="dl-btn dl-btn-primary text-xs"
            onClick={() => {
              setInvite(createLanInvite('127.0.0.1', 14820));
              setError(null);
            }}
          >
            Generate encrypted invite code
          </button>
          {invite && (
            <div className="space-y-1.5 pt-1">
              <div className="font-mono text-[11px] break-all p-2 rounded border" style={{ borderColor: 'var(--border)', background: 'var(--bg-canvas)' }}>
                {invite.code}
              </div>
              <div className="flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                <Shield size={12} aria-hidden="true" />
                Room {invite.roomId} ready ({invite.hostAddress}:{invite.port}). Active relay transport runs over local WebSocket in the desktop build.
              </div>
            </div>
          )}
        </div>

        <form
          className="dl-card p-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = parseLanInvite(joinCode);
            if (!parsed) {
              setError('Invalid invite code format. Codes start with "DL-".');
              setJoined(null);
              return;
            }
            setError(null);
            setJoined(parsed);
          }}
        >
          <label htmlFor="collab-join-code" className="font-semibold block">
            Join with invite code
          </label>
          <input
            id="collab-join-code"
            className="dl-input w-full font-mono text-xs"
            placeholder="DL-..."
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
          />
          <button type="submit" className="dl-btn text-xs">
            Validate &amp; decode invite
          </button>
          {error && (
            <p style={{ color: 'var(--danger)' }} role="alert">
              {error}
            </p>
          )}
          {joined && (
            <p style={{ color: 'var(--accent)' }} role="status">
              Decoded room {joined.roomId} at {joined.hostAddress}:{joined.port} with AES-GCM key.
            </p>
          )}
        </form>
      </div>
    </Modal>
  );
}
