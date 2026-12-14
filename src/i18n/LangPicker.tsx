import { LANGS, lang, setLang, type LangId } from "./index";

export default function LangPicker() {
  return (
    <select className="lang-picker" aria-label="Language" value={lang()} onChange={(e) => setLang(e.target.value as LangId)}>
      {LANGS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
    </select>
  );
}
