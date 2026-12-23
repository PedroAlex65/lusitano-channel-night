import { useRef, useState } from 'react';
import { Link2, Info, Check, RotateCcw, Upload, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { API_BASE_URL, validApiUrl } from '@/lib/tv';

interface SettingsProps {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  apiUrl: string;
  onSave: (value: string) => void;
  onImportFile?: (file: File) => Promise<void> | void;
  onClearChannels?: () => Promise<void> | void;
  importing?: boolean;
  apiError?: string | null;
  apiChannelsCount?: number;
}

export function Settings({
  open,
  onOpenChange,
  apiUrl,
  onSave,
  onImportFile,
  onClearChannels,
  importing = false,
  apiError = null,
  apiChannelsCount = 0,
}: SettingsProps) {
  const [url, setUrl] = useState(apiUrl);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !onImportFile) return;

    setError('');
    setFeedback('');
    try {
      await onImportFile(file);
      setFeedback(`Playlist "${file.name}" enviada.`);
    } finally {
      event.target.value = '';
    }
  };

  const handleClear = async () => {
    if (!onClearChannels) return;
    setError('');
    setFeedback('');
    await onClearChannels();
    setFeedback('Canais da API removidos.');
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setUrl(apiUrl);
        setError('');
        setFeedback('');
        onOpenChange(value);
      }}
    >
      <DialogContent className="settings-dialog">
        <DialogHeader>
          <div className="dialog-icon">
            <Link2 size={23} />
          </div>
          <DialogTitle>Configurações</DialogTitle>
          <DialogDescription>Conecte sua programação. A TV é sua.</DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!validApiUrl(url.trim())) {
              setError('Informe uma URL válida começando com http:// ou https://.');
              return;
            }
            onSave(url.trim());
            onOpenChange(false);
          }}
        >
          <label htmlFor="api-url">URL da API</label>
          <input
            id="api-url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder={API_BASE_URL}
          />
          <p className="field-help">Usaremos /channels e /epg/&#123;channelId&#125;.</p>

          {(onImportFile || onClearChannels) && (
            <div className="playlist-actions" style={{ marginTop: '1rem', display: 'grid', gap: '0.5rem' }}>
              <label htmlFor="m3u-file">Playlist M3U / M3U8 ({apiChannelsCount} na API)</label>
              <input
                ref={fileInputRef}
                id="m3u-file"
                type="file"
                accept=".m3u,.m3u8"
                disabled={importing}
                onChange={handleFileChange}
                className="sr-only"
              />
              <div className="dialog-actions" style={{ justifyContent: 'flex-start', gap: '0.5rem' }}>
                {onImportFile && (
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={importing}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={15} />
                    {importing ? 'Importando...' : 'Importar M3U/M3U8'}
                  </button>
                )}
                {onClearChannels && (
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={importing || apiChannelsCount === 0}
                    onClick={handleClear}
                  >
                    <Trash2 size={15} />
                    Limpar canais
                  </button>
                )}
              </div>
            </div>
          )}

          {feedback && !apiError && <p className="field-help">{feedback}</p>}
          {(error || apiError) && (
            <p role="alert" className="form-error">
              {error || apiError}
            </p>
          )}

          <div className="settings-info">
            <Info size={18} />
            <p>
              Sua API deve permitir conexões deste site (CORS). Em um site HTTPS, use uma API HTTPS. Enquanto ela
              estiver indisponível, você verá os canais fictícios.
            </p>
          </div>

          <div className="dialog-actions">
            <button type="button" className="secondary-button" onClick={() => setUrl(API_BASE_URL)}>
              <RotateCcw size={15} />
              Restaurar padrão
            </button>
            <button type="submit" className="primary-button" disabled={importing}>
              <Check size={16} />
              Salvar alterações
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Shortcuts({ open, onOpenChange }: { open: boolean; onOpenChange: (value: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="settings-dialog">
        <DialogHeader>
          <DialogTitle>Atalhos de teclado</DialogTitle>
          <DialogDescription>Menos cliques, mais TV.</DialogDescription>
        </DialogHeader>
        <div className="shortcut-list">
          <p>
            <span>Trocar de canal</span>
            <span>
              <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd>
            </span>
          </p>
          <p>
            <span>Tela cheia</span>
            <kbd>F</kbd>
          </p>
          <p>
            <span>Ativar / desativar som</span>
            <kbd>M</kbd>
          </p>
          <p>
            <span>Buscar canais</span>
            <kbd>/</kbd>
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
