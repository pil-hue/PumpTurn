import {test} from 'node:test'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {PDFDocument} from 'pdf-lib'
import {weeklyPdf} from '../src/pdf.js'
import {makeDemo,DAY,parseDay} from '../src/model.js'
import {format} from '../src/format.js'
GlobalFonts.registerFromPath('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2','DM')
GlobalFonts.registerFromPath('node_modules/@fontsource/noto-sans-telugu/files/noto-sans-telugu-telugu-500-normal.woff2','Telugu')
GlobalFonts.registerFromPath('node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-500-normal.woff2','Hindi')
for(const lang of ['en','te','hi'])test('weekly A4 PDF in '+lang,async()=>{
 const start=parseDay('2026-12-14'),s=makeDemo(start+3*DAY),week=Array.from({length:7},(_,n)=>start+n*DAY)
 const bytes=await weeklyPdf({s,week,...format(lang)},createCanvas(1,1))
 const doc=await PDFDocument.load(bytes)
 assert.equal(doc.getPageCount(),1)
 assert.ok(doc.getPages()[0].getHeight()>840)
 if(process.env.PDF_OUTPUT)await writeFile(process.env.PDF_OUTPUT+'/'+lang+'.pdf',bytes)
})
