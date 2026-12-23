const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const fx = path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319');
const sources = fs.readdirSync('apps/desktop/host').filter(f=>f.endsWith('.cs')).map(f=>path.join('apps/desktop/host',f));
const test = process.argv.includes('--test');
fs.mkdirSync('dist/native',{recursive:true});
execFileSync(path.join(fx,'csc.exe'),[
  '/nologo','/utf8output','/nowarn:0649','/codepage:65001','/optimize+','/target:'+(test?'exe':'winexe'),
  '/out:dist/native/'+(test?'Review':'Host')+'.exe','/win32icon:apps/desktop/pages/icon.ico',
  '/resource:soup/art/hero.png,hero.png','/resource:apps/desktop/host/Skin.xaml,Skin.xaml',
  '/r:System.Xaml.dll','/r:System.Web.Extensions.dll','/r:System.Net.Http.dll',
  ...['PresentationCore','PresentationFramework','WindowsBase'].map(n=>'/r:'+path.join(fx,'WPF',n+'.dll')),
  ...sources,...(test?['/define:REVIEW',path.join('tests','Review.cs')]:[])
],{stdio:'inherit'});
