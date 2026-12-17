import { Image } from 'expo-image';
import { type Look, outfits } from '@/store/wardrobe';

export const skinColors = ['#FFE0C0','#FFC08A','#DD9060','#AE664B','#764436'];
export const hairColors = ['#302237','#734037','#EB803B','#F7BC53','#654590'];
const ink = '#2B2034';

// All geometry is local. Only validated indices and constant colours enter the SVG.
function portrait(l: Look, close: boolean) {
  const skin = skinColors[l.skin], hair = hairColors[l.tint], coat = outfits[l.outfit].color;
  const long = l.hair === 1 || l.hair === 3;
  const robe = [4,6,7].includes(l.outfit);
  const gold = l.outfit === 6 ? '#FFE8B4' : '#FFD65D';
  const scarf = l.outfit === 5 || l.outfit === 2;
  const circ = (x:number,y:number,r:number,fill:string) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
  const stroke = (path:string, color:string, w:number) => '<path d="'+path+'" stroke="'+color+'" stroke-width="'+w+'" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
  const eyes = [76,124].map(x => l.face === 1 ? stroke('M'+(x-8)+' 92q8 -13 16 0', ink, 5) :
    '<ellipse cx="'+x+'" cy="88" rx="8" ry="11" fill="'+ink+'"/>'+circ(x+2,83,3,'white')).join('');
  const hairline = [
    'M41 87Q20 24 74 25Q122 -5 153 38Q171 59 157 89L142 69L132 51Q104 76 63 63L49 88Z',
    'M39 106Q17 14 100 19Q187 16 161 108L146 77Q118 70 100 44Q84 65 54 74Z',
    'M41 90Q22 51 49 37L41 27L70 27Q100 5 129 23L141 15L144 32Q180 42 157 91L143 68L129 55L120 66L102 52L74 68L62 60Z',
    'M39 103Q13 30 85 23Q162 7 166 75L157 103L145 75H115L110 54L106 75H59Z',
    'M44 79Q27 64 41 50Q39 29 62 30Q77 8 95 23Q122 4 136 29Q155 25 160 45Q182 61 155 83L141 63Q123 70 110 57Q89 70 73 58L60 71Z',
  ][l.hair];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${close?160:200}" height="${close?160:250}" viewBox="${close?'20 7 160 160':'0 0 200 250'}">
  <ellipse cx="100" cy="236" rx="57" ry="8" fill="#122742" opacity=".17"/>
  ${long ? '<rect x="34" y="46" width="132" height="122" rx="51" fill="'+hair+'"/>' : ''}
  ${l.hair===3?circ(59,34,25,hair)+circ(141,34,25,hair):''}
  ${stroke('M83 183L79 223M117 183L122 223','#253653',29)}
  <path d="M92 218H72Q54 220 54 232Q54 237 63 237H88Q95 237 92 218M108 218H128Q146 220 146 232Q146 237 137 237H112Q105 237 108 218" fill="${robe?'#5B3330':coat}"/>
  ${stroke('M58 235H90M110 235H142',robe?gold:'white',5)}
  ${circ(42,185,12,skin)+circ(158,185,12,skin)}
  ${stroke('M80 143Q57 147 44 175M120 143Q143 147 156 175',coat,29)}
  ${stroke('M35 168L56 178M165 168L144 178', robe?gold:'#FFFFFF',5)}
  <path d="M59 196L66 154Q66 133 100 132Q134 133 134 154L141 196Q100 204 59 196" fill="${coat}"/>
  ${robe?`<path d="M66 161L52 210Q100 219 148 210L134 161Z" fill="${coat}"/>
  ${stroke('M75 140L124 162V210M56 207Q100 214 144 207',gold,5)}
  ${stroke('M63 180H137',l.outfit===7?'#EB4564':'#F45937',10)}
  ${circ(100,180,8,gold)+circ(100,180,4,'#088DC0')}
  ${stroke('M75 197l7 -6l7 6l-7 6Z M93 197l7 -6l7 6l-7 6Z M111 197l7 -6l7 6l-7 6Z',gold,3)}`:
  `<path d="M60 188Q100 195 140 188L141 197Q100 205 59 197" fill="#101650" opacity=".2"/>
  ${l.outfit===0?stroke('M88 146V164M112 146V164M77 186L84 176H116L123 186','white',4):
   l.outfit===1 ? stroke('M66 163L78 172L89 163L100 172L111 163L122 172L134 163','#FFF4BD',7):
   '<path d="M100 149L106 162L121 164L110 174L113 188L100 181L87 188L90 174L79 164L94 162" fill="#FFF49F"/>'}
  ${scarf?stroke('M132 142L143 175M66 137Q100 156 134 137',l.outfit===2?'#FF9238':'#FFE1EB',14):''}`}
  ${circ(47,97,14,skin)+circ(153,97,14,skin)}
  <rect x="46" y="37" width="108" height="105" rx="46" fill="${skin}"/>
  <path d="M53 119Q100 155 147 119Q135 145 100 145Q65 145 53 119" fill="#963D2D" opacity=".16"/>
  <path d="${hairline}" fill="${hair}"/>
  ${stroke('M58 45Q68 35 81 35','#FFFFFF',5).replace('<path','<path opacity=".2"')}
  ${eyes}
  <g fill="#FF666B" opacity=".59"><ellipse cx="66" cy="106" rx="10" ry="5"/><ellipse cx="134" cy="106" rx="10" ry="5"/></g>
  ${l.face===2 ? stroke('M89 112Q100 123 111 112',ink,4):
  '<path d="M86 110Q100 113 114 110Q112 126 100 126Q88 126 86 110" fill="#692839"/><path d="M91 122Q100 114 109 122Q100 131 91 122" fill="#FA6872"/>'}
  ${l.accessory===1?'<g fill="none" stroke="#283855" stroke-width="4"><circle cx="75" cy="89" r="19"/><circle cx="125" cy="89" r="19"/><path d="M94 87Q100 83 106 87"/></g>':''}
  ${l.accessory===2?`<path d="M38 61Q33 12 99 12Q167 12 162 61Z" fill="${coat}"/><rect x="34" y="48" width="132" height="22" rx="11" fill="#FFF2DF"/>${circ(100,14,12,'#FFF2DF')}`:''}
  ${l.accessory===3 ? circ(143,46,16,'#FFF1C2')+circ(143,46,11,'#FF9349')+circ(143,46,6,'#FFF5B2') : ''}
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export function Person({ look, height, close = false }: { look: Look; height: number; close?: boolean }) {
  return <Image source={{ uri: portrait(look, close) }} style={{ width: height * (close ? 1 : 0.8), height }} contentFit="contain" accessibilityLabel="" />;
}
