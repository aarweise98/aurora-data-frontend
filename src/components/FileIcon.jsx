export default function FileIcon({ type }) {
  return type === 'folder'
    ? <svg className="file-icon folder" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" /></svg>
    : <svg className="file-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C7.600 3 4 4.300 4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6c0-1.700-3.600-3-8-3zm6 15c-.4.300-2.400 1-6 1s-5.600-.7-6-1v-2.200c1.500.7 3.700 1.200 6 1.200s4.500-.5 6-1.200V18zm0-5c-.4.300-2.400 1-6 1s-5.600-.7-6-1v-2.200C7.500 11.500 9.700 12 12 12s4.500-.5 6-1.200V13z" /></svg>
}
