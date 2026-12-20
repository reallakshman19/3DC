// Display-only tessellation control. Engineering/native dimensions are never changed.
const choices=[16,32,64,128,256];
export function normalizeNativeCurveSegments(value){const n=Number(value);return Number.isInteger(n)&&n>=8&&n<=256?n:64;}
export function configureNativeCurveSegments(statusEl,explicit){
 if(!statusEl?.parentElement||typeof document==='undefined')return normalizeNativeCurveSegments(explicit);
 const parent=statusEl.parentElement;let control=parent.querySelector('[data-native-curve-resolution]');
 if(!control){
  const label=document.createElement('label');label.textContent='Native curve segments / revolution ';label.style.fontSize='0.8em';
  control=document.createElement('select');control.dataset.nativeCurveResolution='';control.setAttribute('aria-label','Native curve segments per revolution');
  for(const n of choices){const o=document.createElement('option');o.value=String(n);o.textContent=String(n);control.append(o);}
  label.append(control);const note=document.createElement('small');note.textContent=' (next load; display approximation)';label.append(note);statusEl.after(label);
  control.value=String(normalizeNativeCurveSegments(explicit));
 }
 if(explicit!=null){const n=normalizeNativeCurveSegments(explicit);if(Array.from(control.options).some(o=>Number(o.value)===n))control.value=String(n);}
 return normalizeNativeCurveSegments(explicit??control.value);
}
