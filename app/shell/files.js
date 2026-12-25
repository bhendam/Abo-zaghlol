// تسليم الملفات للموبايل واختيارها. ملف أندرويد بعدين يغيّر هنا بس.
// ok اتبعت · off المستخدم قفل القايمة · no المشاركة مش متاحة هنا
export async function shareFile(file) {
  try {
    if (!navigator.canShare?.({ files: [file] })) return 'no';
    await navigator.share({ files: [file] });
    return 'ok';
  } catch (e) { return e.name === 'AbortError' ? 'off' : 'no'; }
}
export function download(file) {
  const a = document.createElement('a'), u = URL.createObjectURL(file);
  a.href = u; a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
export const pickFile = input => new Promise(ok => {
  input.value = '';
  input.onchange = () => ok(input.files[0] || null);
  input.oncancel = () => ok(null);
  input.click();
});
