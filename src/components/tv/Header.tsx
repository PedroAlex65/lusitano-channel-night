import { Settings2, Menu, Radio } from 'lucide-react';
export function Header({ onSettings, onMenu }: { onSettings: () => void; onMenu: () => void }) {
  return <header className="header"><div className="header-title"><button className="mobile-menu icon-button" aria-label="Abrir categorias" onClick={onMenu}><Menu size={23}/></button><Radio size={19} className="text-primary"/><span>TV ao vivo</span></div><div className="header-actions"><span className="header-hint">Seu vídeo sempre por perto</span><button className="settings-button" aria-label="Abrir configurações" onClick={onSettings}><Settings2 size={18}/></button></div></header>;
}
