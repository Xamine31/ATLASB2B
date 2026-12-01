import fs from 'node:fs';
import ts from 'typescript';
const required=['src/HotelWorkspace.jsx','src/SearchJourney.jsx','src/v9.css','supabase/migration_v10_4_galeries.sql'];
for(const file of required)if(!fs.existsSync(file))throw Error(`Missing ${file}`);
for(const file of ['src/HotelWorkspace.jsx','src/SearchJourney.jsx']){
 const parsed=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JSX);
 if(parsed.parseDiagnostics.length)throw Error(`${file}: ${parsed.parseDiagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,' ')).join('; ')}`);
}
const hotel=fs.readFileSync('src/HotelWorkspace.jsx','utf8');
const search=fs.readFileSync('src/SearchJourney.jsx','utf8');
const css=fs.readFileSync('src/v9.css','utf8');
const sql=fs.readFileSync('supabase/migration_v10_4_galeries.sql','utf8');
for(const term of ['multiple accept=', 'uploadGallery(', 'deleteGalleryImage(', 'makeCover(', 'PhotoGallery', '/room/${room.id}'])if(!hotel.includes(term))throw Error(`Hotel gallery missing ${term}`);
for(const term of ['nat-public-room-detail','selectedRoomInfo','nat-public-gallery-grid','showRoom(','onClick={closeRoom}'])if(!search.includes(term))throw Error(`Room detail missing ${term}`);
for(const term of ['.v7-recap form label','.v7-recap form input:not([type=checkbox])','.nat-gallery-grid'])if(!css.includes(term))throw Error(`Responsive CSS missing ${term}`);
for(const term of ['enable row level security','gallery_v10_4_read','gallery_v10_4_insert','gallery_v10_4_delete','verify_gallery_room_v10_4'])if(!sql.includes(term))throw Error(`Gallery SQL missing ${term}`);
console.log('NATBEDS V10.4: galleries + room detail + responsive request form checks PASS');
