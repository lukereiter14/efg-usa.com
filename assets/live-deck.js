/* Live deck: pick a freight, see the open deck trailer it rides, to scale.
	Use: <div data-live-deck></div> with live-deck.css, or EFGDeck.mount(box, {pick: 'coils', base: ''}). data-fine="off" leaves out the fine print, for a page that says it elsewhere.
	Trailer figures and fit rules are those of quote-tools.js; tie-down counts are those of securement-guide.html
	(49 CFR 393.106, 393.108, 393.110, 393.120, 393.130). Nothing is sent from here.
	Tests: node tools/test-live-deck.js, node tools/test-live-deck-page.js */
(function (root) {
	'use strict';

	/* ---------- 1. the rules, in inches and pounds: [plan on it, only with a measured or particular trailer] ---------- */
	var T = {
		flatbed: { name: 'Flatbed', h: [98, 104], len: [636, 636], wt: [46000, 48000], deck: 60 },
		step_deck: { name: 'Step deck', h: [118, 128], len: [444, 516], wt: [46000, 48000], deck: 40 },
		rgn: { name: 'RGN', h: [136, 144], len: [288, 600], wt: [35000, 44000], deck: 22 },
		conestoga: { name: 'Conestoga', h: [96, 98], len: [564, 624], wt: [42000, 44000], deck: 60 }
	};
	var WIDE = 102, TALL = 162, HEAVY = 48000, COVERW = 96;
	var HOLD = { chain: 6600, strap: 4000 };   // 3/8 in Grade 70 chain, 4 in webbing (393.108 table)
	function grade(v,l){ return v<=l[0]?'yes':v<=l[1]?'close':'no';}
	function worst(a){ return a.indexOf('no')>-1?'no':a.indexOf('close')>-1?'close':'yes';}
	// one load: l, w, h, wt. cover: true asks for a conestoga first.
	function fit(p,cover){
		var tries=['flatbed','step_deck','rgn'].map(function(k){
			return { key: k,h: grade(p.h,T[k].h),wt: grade(p.wt,T[k].wt),len: grade(p.l,T[k].len) };
		});
		function first(test){ return tries.filter(test)[0]||null;}
		function all(r){ return worst([r.h,r.wt,r.len]);}
		var c={ key:'conestoga',h: grade(p.h,T.conestoga.h),wt: grade(p.wt,T.conestoga.wt),len: grade(p.l,T.conestoga.len) };
		var under=p.w>WIDE?'no':all(c),covered=!!cover&&under!=='no';
		var pick=covered?c:first(function(r){ return all(r)==='yes';})||first(function(r){ return all(r)!=='no';});
		if(!pick){
			pick=p.wt>HEAVY||p.h>T.rgn.h[1]?tries[2]:first(function(r){ return r.h!=='no'&&r.len!=='no';});
			if(pick&&pick.key==='rgn'&&p.l>T.rgn.len[1]) pick=null;
		}
		var far=!pick&&p.l>T.step_deck.len[1];
		var tallLong=far&&p.h>T.flatbed.h[1];
		var deck=T[pick?pick.key:'flatbed'].deck;
		return {
			key: pick?pick.key:null,name: pick?T[pick.key].name:'No standard trailer',conestoga: under,covered: covered,deck: deck,loaded: p.h+deck,
			height: p.h>T.rgn.h[1]||tallLong||(pick&&pick.h==='no')?'permit':(pick&&pick.h==='close')||(far&&p.h>T.flatbed.h[0])?'close':'legal',
			width: p.w>WIDE?'permit':covered&&p.w>COVERW?'close':'legal',
			weight: p.wt>HEAVY||(pick&&pick.wt==='no')?'permit':pick&&pick.wt==='close'?'close':'legal',
			length: pick&&pick.len==='close'?'close':'legal'
		};
	}
	// tie-downs for one article: by length (393.110, not blocked in front), then enough to hold half the weight (393.106).
	// direct: hooked to the freight, so each counts half, and they go on in pairs.
	function ties(l,wt,gear,direct){
		var byLength=l<=60?(wt>1100?2:1):l<=120?2:2+Math.ceil((l-120)/120);
		var byWeight=Math.ceil(wt/2/(HOLD[gear]*(direct?0.5:1)));
		var n=Math.max(byLength,byWeight);
		return direct?n+n % 2:n;
	}

	/* ---------- 2. the freight. Every size is an example. l is the deck it takes up ---------- */
	var F=[
		{ id:'coils',name:'Steel coils',l: 384,w: 48,h: 48,wt: 43500,gear:'chain',arts: 3,al: 44,tie:'eye',eg:'3 coils, 44" across and 48" wide, 14,500 lb each',
			ask:'the weight, width and diameter of each coil, and whether the eye faces the side or the sky',page:'steel-metals-freight.html',more:'Steel and metals freight' },
		{ id:'beams',name:'Structural steel',l: 480,w: 88,h: 36,wt: 43200,gear:'chain',arts: 1,al: 480,eg:"12 beams, W14x90, 40' long, tied down as one stack",
			ask:'the longest piece, the total weight, and whether it ships tarped',page:'steel-metals-freight.html',more:'Steel and metals freight' },
		{ id:'lumber',name:'Lumber',l: 576,w: 92,h: 56,wt: 43200,gear:'strap',arts: 3,al: 192,eg:"12 bundles, 16' long, two wide and two high",
			ask:'the bundle count and size, tarps or mill wrap, and how it comes off',page:'lumber-freight.html',more:'Lumber freight' },
		{ id:'precast',name:'Precast',l: 240,w: 96,h: 118,wt: 30500,gear:'chain',arts: 1,al: 240,eg:"2 wall panels, 20' by 9'6\", standing on an A-frame",
			ask:'the size and weight of each piece, who has the crane at each end, and how a truck gets into the site',page:'precast-freight.html',more:'Precast freight' },
		{ id:'pipe',name:'Pipe',l: 480,w: 90,h: 39,wt: 39700,gear:'chain',arts: 1,al: 480,eg:"20 joints of 12-3/4\" steel pipe, 3/8\" wall, 40' long",
			ask:'the diameter, wall, length and count, and whether your spec calls for straps or chains',page:'pipe-tube-freight.html',more:'Pipe and tube freight' },
		{ id:'machine',name:'Finished machine',l: 168,w: 90,h: 94,wt: 22000,gear:'chain',arts: 1,al: 168,tie:'corner',cover: true,eg:"a machine tool on its skid, 14' long, painted, kept covered",
			ask:'the make, model and weight, the lifting points, and who rigs it at each end',page:'machinery-freight.html',more:'Machinery freight' },
		{ id:'tall',name:'Tall machine',l: 120,w: 96,h: 134,wt: 26000,gear:'chain',arts: 1,al: 120,tie:'corner',eg:"a press on its skid, 11'2\" tall",
			ask:'the tallest point, measured, the center of gravity, and what can come off to bring it down',page:'machinery-freight.html',more:'Machinery freight' },
		{ id:'oversize',name:'Oversize piece',l: 312,w: 144,h: 150,wt: 30000,gear:'chain',arts: 1,al: 312,eg:"a tank on saddles, 26' long and 12' across",
			ask:'for a drawing with the widest and tallest points, the weight, both sites, and how far the dates can move',page:'heavy-haul.html',more:'Heavy haul' }
	];
	function own(p){
		return { id:'own',name:'Your own size',l: p.l,w: p.w,h: p.h,wt: p.wt,gear:'chain',arts: 1,al: p.l,eg:'',
			ask:'what it is, how it loads at each end, and whether it needs a tarp',page:'send-a-load.html#load='+[p.l,p.w,p.h,p.wt].join(','),more:'Use these numbers in a quote' };
	}
	function tieCount(f){ return f.arts*ties(f.al,f.wt/f.arts,f.gear,f.tie==='corner');}

	var api={ fit: fit,ties: ties,tieCount: tieCount,FREIGHT: F,TRAILERS: T,HOLD: HOLD,own: own };
	if(typeof module!=='undefined'&&module.exports){ module.exports=api;return;}
	root.EFGDeck=api;

	/* ---------- 3. small helpers ---------- */
	var doc=root.document,uid=0;
	function r1(n){ return Math.round(n*10)/10;}
	function ft(i){ i=Math.round(i);return Math.floor(i/12)+'\u2032'+(i % 12)+'\u2033';}
	function marks(t){ return t.replace(/(\d)(['"])/g,function(m,d,q){ return d+(q==="'"?'\u2032':'\u2033');});}   // foot and inch marks for the words on the page
	function lb(n){ return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',')+' lb';}
	function P(d,c){ return '<path class="'+c+'" d="'+d+'"/>';}
	function R(x,y,w,h,c,rx){ return '<rect class="'+c+'" x="'+r1(x)+'" y="'+r1(y)+'" width="'+r1(w)+'" height="'+r1(h)+'"'+(rx?' rx="'+rx+'"':'')+'/>';}
	function C(x,y,r,c){ return '<circle class="'+c+'" cx="'+r1(x)+'" cy="'+r1(y)+'" r="'+r1(r)+'"/>';}
	function times(n,f){ var s='';for(var i=0;i<n;i++) s+=f(i);return s;}

	/* ---------- 4. the drawing. One unit is one inch. Side view: y 0 is the road (deck for the load), up is minus. ---------- */
	var ROAD=222,MID=372,BOTTOM=462,LEFT=-266,NEAR=-14,RIGHT=680;
	// each trailer as the same list of numbers, so one can turn into another:
	// 8 points along the top, 8 along the bottom, two axles and their wheel size, landing gear, length, cover
	function shape(key,l){
		var L,top,bot,a,w;
		if(key==='step_deck'){
			L=l>444?636:576;
			top=[0,60,66,60,131,60,132,40,300,40,440,40,L-40,40,L,40];
			bot=[0,50,66,49,118,47,124,27,300,25,440,27,L-40,33,L,35];a=[L-104,L-53,17.5];
		} else if(key==='rgn'){
			w=Math.max(348,l+12);L=139+w+139;
			top=[0,59,50,59,104,59,139,22,139+w-1,22,139+w+26,40,L-40,40,L,40];
			bot=[0,49,50,48,92,46,126,12,139+w+4,11,139+w+34,29,L-40,32,L,35];a=[L-88,L-37,17.5];
		} else {
			L=l>(key==='conestoga'?564:576)?636:576;
			top=[0,60,66,60,131,60,132,60,300,60,440,60,L-40,60,L,60];
			bot=[0,51,66,49,104,46,150,36,300,34,400,36,440,47,L,52];a=[L-156,L-36,20];
		}
		return top.concat(bot,a,[key==='rgn'?84:124,L,key==='conestoga'?1:0,T[key||'flatbed'].deck]);
	}
	var AX=32,GEAR=35,LEN=36,COV=37,DECK=38;
	function wheel(x,y,r,c){ return '<g class="'+(c||'k-wh')+'">'+C(x,y,r,'k-tire')+C(x,y,r*0.55,'k-rim')+C(x,y,r*0.2,'k-hub')+'</g>';}
	function trailerSide(v){
		function line(i,up){ var s=[],j;for(j=0;j<8;j++){ var k=i+(up?14-j*2:j*2);s.push(r1(v[k])+' '+r1(-v[k+1]));} return s.join('L');}
		var L=v[LEN],g=v[GEAR],gy=-36,s='';
		s+=P('M'+r1(g)+' '+r1(gy-12)+'V-15M'+r1(g-9)+' -15H'+r1(g+9),'k-leg');
		s+=P('M'+line(0)+'L'+line(16,true)+'Z','k-deck');
		// rub rail, just under the deck line
		s+=P('M'+[0,1,2,3,4,5,6,7].map(function(j){ return r1(v[j*2])+' '+r1(4-v[j*2+1]);}).join('L'),'k-rail');
		s+=P('M'+r1(L-1)+' -36V-14','k-flap')+R(L-5,7-v[15],4,4,'k-lamp');
		return s+wheel(v[AX],-v[AX+2],v[AX+2])+wheel(v[AX+1],-v[AX+2],v[AX+2]);
	}
	function trailerPlan(v){
		var L=v[LEN],s=R(0,-51,L,102,'k-floor',1),x;
		s+=P([-34,-17,0,17,34].map(function(y){ return 'M2 '+y+'H'+r1(L-2);}).join(''),'k-plank');
		// where the deck changes height
		var a=v[4],b=v[6],c=v[8],d=v[10],steps='';
		if(Math.abs(v[5]-v[7])>1) steps+='M'+r1(b)+' -51V51'+(b-a>6?'M'+r1(a)+' -51V51':'');
		if(Math.abs(v[9]-v[11])>1) steps+='M'+r1(c)+' -51V51M'+r1(d)+' -51V51';
		if(steps) s+=P(steps,'k-edge');
		var pk='';
		for(x=12;x<L-6;x+=24) pk+='M'+x+' -51v3M'+x+' 51v-3';
		return s+P(pk,'k-pocket');
	}
	function cover(v){
		var L=v[LEN],k=v[COV],n=Math.round(L/48),i,b='',p='',top=-159;
		if(k<0.02) return ['',''];
		var e=4+(L-8)*k,d='M4 -60V'+(top+12)+'Q4 '+top+' 16 '+top+'H'+r1(e-12)+'Q'+r1(e)+' '+top+' '+r1(e)+' '+(top+12)+'V-60';
		for(i=1;i<n;i++){ var x=r1(4+(e-4)*i/n);b+='M'+x+' '+top+'V-60';p+='M'+x+' -51V51';}
		return [P(d+'Z','k-cover')+P(b,'k-bow'),R(4,-51,e-4,102,'k-cover',3)+P(p,'k-bow')];
	}
	// the truck in front, kept quiet: it is there for scale
	var TRACTOR='<g class="k-truck">'+
		P('M-256 -14V-32H-251V-70Q-250 -80 -238 -83L-178 -92L-154 -124L-104 -134H-54Q-46 -134 -46 -126V-42H88V-34H-230V-14Z','k-cab') +
		P('M-168 -91L-149 -117Q-147 -120 -143 -120H-128V-88Z','k-glass') +
		P('M-178 -92V-42M-124 -126V-42M-124 -88H-170M-134 -80h7M-108 -112h28v18h-28ZM-251 -66h11M-251 -60h11M-251 -54h11M-251 -48h11M-176 -28h70v-14h-70ZM-228 -34A24 24 0 0 1 -183 -34','k-thin') +
		wheel(-206,-20,20,'k-wh q')+wheel(10,-20,20,'k-wh q')+wheel(62,-20,20,'k-wh q')+'</g>';
	var TRACTORP='<g class="k-truck">'+P('M-46 -17H88V17H-46M88 -17V17','k-cab')+R(-10,-48,40,20,'k-cab')+R(-10,28,40,20,'k-cab')+R(42,-48,40,20,'k-cab')+R(42,28,40,20,'k-cab') +
		P('M-248 -26Q-252 0 -248 26Q-246 38 -232 40L-178 46V48H-54Q-46 48 -46 40V-40Q-46 -48 -54 -48H-178V-46L-232 -40Q-246 -38 -248 -26Z','k-cab') +
		P('M-176 -43Q-184 0 -176 43L-160 38Q-166 0 -160 -38Z','k-glass')+P('M-122 -48V48M-240 -24L-184 -30M-240 24L-184 30','k-thin')+'</g>';

	// each freight, side and plan, as line work: x from its own front end, y 0 on the deck.
	// "class path|class path"; @x y r is a circle; ~n dx dy repeats it
	var ART={
		coils: ['woodM-4 0L13 0L2-13zM48 0L31 0L42-13zM-4-3h52v3h-52z~3 170|body@22 -26 22~3 170|fine@22 -26 19.4@22 -26 17@22 -26 14.6~3 170|hole@22 -26 12~3 170',
			'woodM-6-27h6v54h-6zM44-27h6v54h-6z~3 170|bodyM0-24h44v48h-44z~3 170|dashM10-24V24M34-24V24~3 170|fineM5-24V24M39-24V24~3 170'],
		beams: ['woodM22-4h4v4h-4zM22-22h4v4h-4z~6 86.4|bodyM0-18h480v14h-480zM0-36h480v14h-480z|lineM0-16.4h480M0-5.6h480M0-34.4h480M0-23.6h480',
			'woodM22-47h4v94h-4z~6 86.4|bodyM0-43.1h480v13.7h-480z~6 0 14.5|fineM0-36.9h480M0-35.6h480~6 0 14.5'],
		lumber: ['woodM15.5-4h5v4h-5zM93.5-4h5v4h-5zM171.5-4h5v4h-5zM15.5-32h5v4h-5zM93.5-32h5v4h-5zM171.5-32h5v4h-5z~3 192|pineM1.5-28h189v24h-189zM1.5-56h189v24h-189z~3 192|grainM1.5-24h189M1.5-20h189M1.5-16h189M1.5-12h189M1.5-8h189M1.5-52h189M1.5-48h189M1.5-44h189M1.5-40h189M1.5-36h189~3 192|lineM47.5-28v24M143.5-28v24M47.5-56v24M143.5-56v24~3 192',
			'pineM1.5-46h189v45h-189zM1.5 1h189v45h-189z~3 192|grainM1.5-39.6h189M1.5-33.2h189M1.5-26.8h189M1.5-20.4h189M1.5-14h189M1.5-7.6h189M1.5 7.4h189M1.5 13.8h189M1.5 20.2h189M1.5 26.6h189M1.5 33h189M1.5 39.4h189~3 192|lineM47.5-46v45M143.5-46v45M47.5 1v45M143.5 1v45~3 192'],
		precast: ['steelM-8 0V-6H248V0z|stoneM0-118h240v112h-240z|fineM0-84h240M0-40h240M80-118v112M160-118v112|hole@40 -100 3|hole@40 -22 3|hole@200 -100 3|hole@200 -22 3',
			'frameM-8-48h256v96h-256z|lineM10-40V40M65-40V40M120-40V40M175-40V40M230-40V40M-8-4h256M-8 4h256|stoneM0-44h240v30h-240z|lineM0-20h240|fineM80-44v30M160-44v30|stoneM0 14h240v30h-240z|lineM0 20h240|fineM80 14v30M160 14v30'],
		pipe: ['woodM34-4h6v4h-6z~5 100|bodyM0-27.7h480v12.8h-480z|shineM1-24.4h478|bodyM0-38.8h480v12.8h-480zM0-16.7h480v12.8h-480z|shineM1-35.5h478M1-13.4h478|postM24-44h4v47h-4z~5 108',
			'bodyM0-44.6h480v12.8h-480z~7 0 12.75|shineM1-40.6h478~7 0 12.75|postM24-51h4v5h-4zM24 46h4v5h-4z~5 108'],
		machine: ['woodM-2-6h172v3h-172zM8-3h16v3h-16zM76-3h16v3h-16zM144-3h16v3h-16z|bodyM0-6V-82Q0-88 6-88H30L38-94H122L130-76H164Q168-76 168-72V-6z|glassM40-80h34v44h-34z|glassM76-80h34v44h-34z|lineM71-64v14M79-64v14M34-88V-6M118-88V-6M34-28H118M4-20h26M128-20h34|fineM8-72h18M8-67h18M8-62h18M8-57h18M8-52h18|glassM132-66h24v18h-24z|fineM134-42h4M142-42h4M150-42h4M134-36h20',
			'woodM-2-45h172v90h-172z|bodyM0-40H130V-30H168V34H118V43H34V36H0z|lineM34-40V36M118-40V34M34 18H118M130-30V34|glassM46-30h60v36h-60z|fine@17 -14 9@17 -14 4M138-20h22M138-14h22M138-8h22'],
		tall: ['woodM-4-8h128v5h-128zM6-3h16v3h-16zM52-3h16v3h-16zM98-3h16v3h-16z|bodyM0-8V-40H120V-8z|bodyM8-98h24v58h-24z|bodyM88-98h24v58h-24z|voidM32-98h56v58h-56z|bodyM36-92h48v22h-48z|lineM44-98v6M76-98v6M36-76h48|bodyM40-46h40v6h-40z|bodyM0-98V-128Q0-134 6-134H114Q120-134 120-128V-98z|line0@60 -115 13@60 -115 4|fineM10-124h26M10-118h26M10-112h26M86-122h24v14h-24zM20-90v42M100-90v42M10-30h100M10-18h30M80-18h30',
			'woodM-4-48h128v96h-128z|bodyM0-40h120v80h-120z|lineM32-40V40M88-40V40|line0M42-22h36v44h-36z@60 0 13@60 0 4|fineM8-25h16M8-15h16M8-5h16M8 5h16M8 15h16M8 25h16|line0M95-18h18v36h-18z'],
		oversize: ['steelM47 0V-30H77V0zM41 0H83|steelM235 0V-30H265V0zM229 0H271|bodyM26-150H286C306-150 312-114 312-78S306-6 286-6H26C6-6 0-42 0-78S6-150 26-150z|fineM26-150V-6M91-150V-6M156-150V-6M221-150V-6M286-150V-6|shineM18-124H294|line0@156 -70 15@156 -70 11@169 -70 .8@165.2 -60.8 .8@156 -57 .8@146.8 -60.8 .8@143 -70 .8@146.8 -79.2 .8@156 -83 .8@165.2 -79.2 .8|steelM47-11V-30H77V-11|fineM57-30V-11M67-30V-11|steelM235-11V-30H265V-11|fineM245-30V-11M255-30V-11',
			'bodyM26-72H286C306-72 312-36 312 0S306 72 286 72H26C6 72 0 36 0 0S6-72 26-72z|fineM26-72V72M91-72V72M156-72V72M221-72V72M286-72V72|shineM18-30H294|line0@90 0 7@90 0 4@222 0 5']
	};
	function ink(a){
		return a.split('|').map(function(t){
			var m=/^([a-z]+0?)([^~]*)~?(\S*) ?(\S*) ?(.*)$/.exec(t),d=P(m[2].replace(/@(\S+) ([^ ]+) ([\d.]+)/g,function(q,x,y,r){ return 'M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+-2*r+' 0z';}),'f-'+m[1]);
			return times(m[3]||1,function(i){ return '<g transform="translate('+r1(i*m[4])+' '+r1(i*m[5])+')">'+d+'</g>';});
		}).join('');
	}
	function drawOwn(f){
			var l=f.l,w=f.w,h=f.h,k=Math.min(14,l/4,w/4,h/4),cx=l/2;
			function box(t,d,q){
				var g=R(0,t,l,d,'f-body',1),e=q-3,r=Math.min(9,d/4,l/4),y=t+d/2;
				g+=P('M4 '+(t+4+e)+'v'+-e+'h'+e+'M'+(l-4-e)+' '+(t+4)+'h'+e+'v'+e+'M'+(l-4)+' '+(t+d-4-e)+'v'+e+'h'+-e+'M'+(4+e)+' '+(t+d-4)+'h'+-e+'v'+-e,'f-line');
				return g+C(cx,y,r,'f-line0')+P('M'+cx+' '+y+'V'+(y-r)+'A'+r+' '+r+' 0 0 1 '+(cx+r)+' '+y+'ZM'+cx+' '+y+'V'+(y+r)+'A'+r+' '+r+' 0 0 1 '+(cx-r)+' '+y+'Z','f-solid');
			}
			return [box(-h,h,k),box(-w/2,w,k)];
	}
	// chains and straps, one group for each, so they go on one at a time
	function tieArt(f,n,x,xs){
		var c=f.gear==='strap'?'t-strap':'t-chain',S=[],Q=[],i;
		function T1(d,dots){ return P(d,c).replace('/>',' pathLength="1"/>')+dots.map(function(q){ return R(q[0]-2.2,q[1]-2.2,4.4,4.4,'t-end');}).join('');}
		if(f.tie==='eye'){
			xs.forEach(function(q){
				[-1,1].forEach(function(k){
					S.push(T1('M'+(q+k*3)+' -16L'+(q+k*44)+' 3',[[q+k*44,3]]));
					Q.push(T1('M'+(q+k*44)+' -50L'+(q+k*5)+' -24M'+(q+k*44)+' 50L'+(q+k*5)+' 24',[[q+k*44,-50],[q+k*44,50]]));
				});
			});
		} else if(f.tie==='corner'){
			// half the count is on the near side, half on the far side: the side view shows the near ones
			for(i=0;i<n/2;i++){
				var k=i % 2?1:-1,a=k<0?x+4:x+f.l-4;
				S.push(T1('M'+a+' -20L'+(a+k*40)+' 3',[[a+k*40,3]]));
				S.push('');
				Q.push(T1('M'+a+' 34L'+(a+k*40)+' 50',[[a+k*40,50]]));
				Q.push(T1('M'+a+' -34L'+(a+k*40)+' -50',[[a+k*40,-50]]));
			}
		} else {
			var per=n/f.arts,len=f.l/f.arts,j;
			for(j=0;j<f.arts;j++) for(i=0;i<per;i++){
				var m=Math.min(26,len/6),q=x+j*len+(per===1?len/2:m+i*(len-2*m)/(per-1)),w=f.w/2,y=Math.max(51,w);
				S.push(T1('M'+r1(q)+' '+-f.h+'V3',[[q,3]])+(f.id==='oversize'?'':P('M'+r1(q-5)+' '+(-f.h+6)+'v-6h10v6','t-guard')));
				Q.push(T1('M'+r1(q)+' '+-y+'V'+y,[[q,-50],[q,50]]));
			}
		}
		return [S,Q];
	}

	// where the load sits: near the middle of the deck between the truck and the axles
	function place(f,key,v){
		var a=key==='step_deck'?132:key==='rgn'?139:0,b=key==='rgn'?v[8]+1:v[LEN],mid=key==='rgn'?(a+b)/2:key==='step_deck'?312:f.l>470?v[LEN]/2:286;
		return Math.round(Math.max(a,Math.min(mid-f.l/2,b-f.l>a?b-f.l:a)));
	}
	function scene(f,r){
		var key=r.key||'flatbed',v=shape(key,f.l),x=place(f,key,v),xs=null,x1=x+f.l;
		if(f.tie==='eye') xs=[x+22,x+192,x+362];
		var n=tieCount(f),art=ART[f.id]?ART[f.id].map(ink):drawOwn(f),t=tieArt(f,n,x,xs);
		art=art.map(function(q){ return '<g transform="translate('+x+')">'+q+'</g>';});
		return { v: v,x: x,x1: x1,art: art,ties: t,n: n };
	}

	/* ---------- 5. words ---------- */
	var TAG={ legal:'Legal',close:'Close',permit:'Permit' };
	function listed(a){ return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];}
	function why(f,r,want){
		var over=['height','width','weight'].filter(function(k){ return r[k]==='permit';}),near=['height','width','weight','length'].filter(function(k){ return r[k]==='close';}),s;
		if(!r.key) s='No standard trailer covers it on paper. We work out the trailer from the piece.';
		else if(r.key==='conestoga') s='The cover closes over the freight, so no tarp touches it.';
		else if(r.key==='step_deck') s=(f.h>T.flatbed.h[1]?'Too tall for a flatbed.':f.h<=100?'A flatbed takes it too, on a deck 5\' high or lower. A step deck leaves more room.':'Close on a flatbed.')+' The lower deck takes freight up to about 9\'10".';
		else if(r.key==='rgn') s=f.h>T.step_deck.h[1]||r.height!=='legal'?'Too tall for a step deck. The well sits about 2\' off the road.':f.wt>HEAVY?'Too heavy for a flatbed. An RGN can take more axles.':'The well sits about 2\' off the road.';
		else s='Under 8\'4" tall, so it rides a flatbed and loads from the side or overhead.';
		if(r.key==='flatbed'&&f.h>T.flatbed.h[0]) s='It rides a flatbed if the measured deck is low enough.';
		if(want&&r.key&&!r.covered) s+=' It does not fit a conestoga, so it rides under tarps.';
		if(over.length) s+=' Over legal '+listed(over)+'. A permit is usually needed.';
		else if(near.length) s+=' '+(near.join()==='length'?'The length needs a longer or a measured deck.':near[0].charAt(0).toUpperCase()+listed(near).slice(1)+(near.length>1?' are':' is')+' close, so we measure before we quote.');
		return s;
	}

	/* ---------- 6. the component ---------- */
	var SL=[['l','Length',48,636,6,ft],['w','Width',24,168,2,ft],['h','Height',12,156,2,ft],['wt','Weight',500,80000,100,lb]];
	function mount(box,opt){
		if(!box||box.getAttribute('data-ldk')) return;
		opt=opt||{};
		box.setAttribute('data-ldk','1');
		var id='ldk'+(++uid),base=opt.base||'',still=root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)');
		var byId={};F.forEach(function(f){ byId[f.id]=f;});
		var now=byId[opt.pick]||F[0],covered=!!now.cover,mine=null;
		box.classList.add('ldk');
		box.innerHTML='<div class="ldk-in"><fieldset class="ldk-pick"><legend>What do you ship?</legend><div class="ldk-opts">'+
			F.concat([own(F[0])]).map(function(f){ return '<label class="ldk-o"><input type="radio" name="'+id+'" value="'+f.id+'"'+(f===now?' checked':'')+'><span>'+f.name+'</span></label>';}).join('')+'</div></fieldset>'+
			'<div class="ldk-stage"><div class="ldk-head"><p class="ldk-name"></p><label class="ldk-cov"><input type="checkbox"'+(covered?' checked':'')+'><i aria-hidden="true"></i><span>Keep it covered</span></label></div>'+
			'<div class="ldk-fig"><svg role="img" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="'+id+'x" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path class="k-hatch" d="M0 0V7"/></pattern></defs>'+
			'<g transform="translate(0 '+ROAD+')"><path class="k-road" d="M-400 0H1200"/>'+TRACTOR+'<g data-g="ts"></g><g data-g="ls"><g data-g="fs"></g><g data-g="xs"></g></g><g data-g="cs"></g><path class="k-limit" d="M-400 '+-TALL+'H1200"/><g data-g="os"></g></g>'+
			'<g transform="translate(0 '+MID+')">'+TRACTORP+'<g data-g="tp"></g><path class="k-limit" d="M-400 -51H1200M-400 51H1200"/><g data-g="lp"><g data-g="fp"></g><g data-g="xp"></g></g><g data-g="cp"></g><g data-g="op"></g></g><g data-g="dim"></g></svg></div></div>'+
			'<div class="ldk-size">'+SL.map(function(s){ return '<div class="ldk-s"><label for="'+id+s[0]+'">'+s[1]+'</label><output for="'+id+s[0]+'"></output><i class="ldk-t"></i><input type="range" id="'+id+s[0]+'" min="'+s[2]+'" max="'+s[3]+'" step="'+s[4]+'"></div>';}).join('')+'</div>'+
			'<div class="ldk-out"><dl class="ldk-nums">'+['Loaded height','Tie-downs'].map(function(t){ return '<div><dt>'+t+'</dt><dd><b></b><i></i></dd></div>';}).join('')+'</dl>'+
			'<div class="ldk-say"><div><p class="ldk-why" role="status"></p><p class="ldk-eg"></p></div><div><p class="ldk-ask"></p><a class="ldk-go"></a></div></div>'+
			(opt.fine===false?'':'<p class="ldk-fine">'+marks('Typical trailer figures, drawn to scale against a 13\'6" height limit, the common one. Some states differ. The carrier and its driver decide the final securement.')+'</p>')+'</div></div>';
		function $(q){ return box.querySelector(q);}
		var g={};[].forEach.call(box.querySelectorAll('[data-g]'),function(e){ g[e.getAttribute('data-g')]=e;});
		var svg=$('svg'),stage=$('.ldk-stage'),fig=$('.ldk-fig'),out=$('.ldk-out'),cells=[].slice.call(box.querySelectorAll('.ldk-nums>div'));
		var radios=[].slice.call(box.querySelectorAll('.ldk-o input')),cov=$('.ldk-cov input'),sliders=SL.map(function(s){ return doc.getElementById(id+s[0]);});
		var sc=null,res=null,v=null,u=1,wide=true,raf=0;

		function words(f,r,n,want){
			$('.ldk-name').textContent=r.name;
			var vals=[[ft(r.loaded),TAG[r.height],r.height],[n+' '+f.gear+(n>1?'s':''),f.id==='own'?'At least, as one piece':'At least','legal']];
			// the width and the weight are judged beside their own sliders
			[[1,TAG[r.width],r.width],[3,r.weight==='legal'?'Fits':TAG[r.weight],r.weight]].forEach(function(a){ var t=sliders[a[0]].parentNode.querySelector('.ldk-t');t.textContent=a[1];t.className='ldk-t is-'+a[2];});
			cells.forEach(function(c,i){ c.querySelector('b').textContent=vals[i][0];var t=c.querySelector('i');t.textContent=vals[i][1];t.className='is-'+vals[i][2];});
			$('.ldk-eg').textContent=f.eg?'Example: '+marks(f.eg)+'.':'Your own size, drawn as one piece.';
			$('.ldk-why').textContent=marks(why(f,r,want));
			$('.ldk-ask').innerHTML='<b>Before we quote, we ask</b> '+f.ask+'.';
			var a=$('.ldk-go');a.textContent=f.more;a.setAttribute('href',base+f.page);
			box.setAttribute('data-trailer',r.key||'none');
		}
		function dims(){
			var f=now,x=sc.x,x1=sc.x1,L=sc.v[LEN],top=ROAD-res.loaded,dx=Math.max(L+18,x1+14),gx=6*u,w=f.w/2,s='',y=ROAD+26*Math.min(u,1.4)+4,tk=4*u;
			function t(px,py,a,txt,c,rot){ return '<text class="'+(c||'d-t')+'" x="'+r1(px)+'" y="'+r1(py)+'" text-anchor="'+a+'"'+(rot?' transform="rotate(-90 '+r1(px)+' '+r1(py)+')"':'')+'>'+txt+'</text>';}
			var hc=res.height==='permit'?' hot':'',wc=res.width==='permit'?' hot':'';
			// from the freight down to its plan
			s+=P('M'+x+' '+(ROAD+4)+'V'+(MID-w-3)+'M'+x1+' '+(ROAD+4)+'V'+(MID-w-3),'d-proj');
			s+=P('M'+x+' '+y+'H'+x1+'M'+x+' '+(y-tk)+'v'+2*tk+'M'+x1+' '+(y-tk)+'v'+2*tk,'d-l')+t((x+x1)/2,y+4.4*u,'middle',ft(x1-x));
			s+=P('M'+(x1+4)+' '+top+'H'+(dx+tk),'d-proj')+P('M'+dx+' '+top+'V'+ROAD+'M'+(dx-tk)+' '+top+'h'+2*tk+'M'+(dx-tk)+' '+ROAD+'h'+2*tk,'d-l'+hc)+t(dx+4.4*u,(top+ROAD)/2,'middle',ft(res.loaded),'d-t'+hc,true);
			s+=P('M'+(x1+4)+' '+(MID-w)+'H'+(dx+tk)+'M'+(x1+4)+' '+(MID+w)+'H'+(dx+tk),'d-proj')+P('M'+dx+' '+(MID-w)+'V'+(MID+w)+'M'+(dx-tk)+' '+(MID-w)+'h'+2*tk+'M'+(dx-tk)+' '+(MID+w)+'h'+2*tk,'d-l'+wc)+t(dx+4.4*u,MID,'middle',ft(f.w),'d-t'+wc,true);
			var l0=(wide?LEFT:NEAR)+gx;
			s+=t(l0,ROAD-TALL-5*u,'start','Legal 13\u20326\u2033','d-c')+t(l0,MID+51+13*u,'start','Legal 8\u20326\u2033','d-c');
			g.dim.innerHTML=s;
		}
		function hot(){
			// the part that is past the legal line
			var f=now,a='',b='',k='style="fill:url(#'+id+'x)"',e=f.id==='oversize'?15:0,o=res.loaded-TALL;
			if(res.height==='permit'&&o>0) a='<rect '+k+' x="'+(sc.x+e)+'" y="'+-res.loaded+'" width="'+(f.l-2*e)+'" height="'+o+'"/>';
			if(res.width==='permit'){ o=f.w/2-51;b=[-f.w/2,51].map(function(y){ return '<rect '+k+' x="'+(sc.x+e)+'" y="'+y+'" width="'+(f.l-2*e)+'" height="'+o+'"/>';}).join('');}
			g.os.innerHTML=a;g.op.innerHTML=b;
		}
		function deck(n){
			v=n;g.ts.innerHTML=trailerSide(n);g.tp.innerHTML=trailerPlan(n);
			var c=cover(n);g.cs.innerHTML=c[0];g.cp.innerHTML=c[1];
		}
		function load(){
			g.fs.innerHTML=sc.art[0];g.fp.innerHTML=sc.art[1];
			function wrap(a){ return a.map(function(t){ return '<g class="tie">'+t+'</g>';}).join('');}
			g.xs.innerHTML=wrap(sc.ties[0]);g.xp.innerHTML=wrap(sc.ties[1]);
			hot();dims();
		}
		function ride(up,dip){   // the load stands on the deck, wherever the deck is
			g.ls.setAttribute('transform','translate(0 '+r1(dip-v[DECK])+')');
			g.fs.setAttribute('transform','translate(0 '+r1(-up)+')');
			g.ts.setAttribute('transform','translate(0 '+r1(dip*0.6)+')');
			var k=1+up/900;
			g.fp.setAttribute('transform',up?'translate('+r1((sc.x+sc.x1)/2*(1-k))+' 0) scale('+k+')':'');
		}
		function fade(o){ g.fs.style.opacity=g.fp.style.opacity=o;}
		function tied(p){   // 0 none, 1 all on
			[g.xs,g.xp].forEach(function(e){
				var k=e.children,i;
				for(i=0;i<k.length;i++){ var q=Math.max(0,Math.min(1,p*(k.length+1.5)/2.5-i/2.5));k[i].style.setProperty('--k',String(1-q));k[i].style.opacity=q>0?'':'0';}
			});
			g.os.style.opacity=g.op.style.opacity=p>=1?'':String(Math.max(0,p));
		}
		function view(){
			var w=fig.clientWidth||900;wide=stage.clientWidth>=620;
			var a=wide?LEFT:NEAR,b=Math.max(RIGHT,sc?sc.v[LEN]+50:0);
			svg.setAttribute('viewBox',a+' 0 '+(b-a)+' '+BOTTOM);
			u=(b-a)/w;svg.style.setProperty('--u',r1(u*100)/100);
		}
		function settle(){ root.cancelAnimationFrame(raf);raf=0;deck(sc.v);ride(0,0);fade(1);tied(1);box.setAttribute('data-ready','1');}
		function ease(t){ return t<0?0:t>1?1:t*t*(3-2*t);}
		// lift the old load off, change the trailer, set the new one down, then tie it
		function play(from,next){
			root.cancelAnimationFrame(raf);box.removeAttribute('data-ready');
			var t0=0,swapped=false,start=v.slice(),same=start.join()===next.v.join(),t2=same?190:420;
			g.dim.style.opacity='0';
			function frame(t){
				if(!t0) t0=t;
				var d=t-t0,i,m;
				if(d<190&&!swapped){ ride(70*ease(d/190),0);fade(1-ease(d/190));tied(0);}
				else {
					if(!swapped){ swapped=true;sc=next;view();load();tied(0);}
					m=ease((d-170)/380);if(!same||d<230) deck(start.map(function(q,j){ return q+(sc.v[j]-q)*m;}));
					i=Math.max(0,Math.min(1,(d-t2)/320));
					var up=92*(1-i*i),b=d-t2-320;
					ride(up,b>0?5*Math.exp(-b/110)*Math.sin(b/38):0);fade(Math.min(1,i*2.4));
					tied(b>60?Math.min(1,(b-60)/480):0);
					g.dim.style.opacity=b>0?String(Math.min(1,b/260)):'0';
					if(b>700){ settle();g.dim.style.opacity='';return;}
				}
				raf=root.requestAnimationFrame(frame);
			}
			raf=root.requestAnimationFrame(frame);
		}
		function sync(){
			sliders.forEach(function(e,i){
				var s=SL[i],val=now[s[0]];e.value=val;e.setAttribute('aria-valuetext',s[5](val));e.parentNode.querySelector('output').textContent=s[5](val);
				e.style.setProperty('--p',r1((val-s[2])/(s[3]-s[2])*100)+'%');
			});
			cov.checked=covered;radios.forEach(function(e){ e.checked=e.value===now.id;});
		}
		function show(how){
			var r=fit(now,covered),next=scene(now,r),first=!sc;
			res=r;words(now,r,next.n,covered);sync();
			svg.setAttribute('aria-label',r.name+' from the side and from above, to scale, carrying '+(marks(now.eg)||'your piece, '+ft(now.l)+' long')+'. '+ft(r.loaded)+' tall loaded, '+ft(now.w)+' wide, '+next.n+' '+now.gear+(next.n>1?'s':'')+' at least.');
			if(first||!how||(still&&still.matches)){ sc=next;view();load();g.dim.style.opacity='';settle();return;}
			if(how==='drop') return play(sc,next);
			// a slider: the piece follows the hand, the trailer changes under it
			var start=v.slice(),t0=0;root.cancelAnimationFrame(raf);sc=next;view();load();fade(1);g.dim.style.opacity='';tied(1);
			if(start.join()===next.v.join()) return settle();
			raf=root.requestAnimationFrame(function frame(t){
				if(!t0) t0=t;
				var m=ease((t-t0)/320);deck(start.map(function(q,j){ return q+(sc.v[j]-q)*m;}));ride(0,0);
				if(m<1) raf=root.requestAnimationFrame(frame);else settle();
			});
		}
		// the words take the same room whatever is picked, so nothing below moves
		function level(){
			out.style.minHeight='';
			var most=0,say=$('.ldk-say'),tests=F.map(function(f){ return [f,!!f.cover];});
			tests.push([own({ l: 400,w: 120,h: 150,wt: 60000 }),true],[own({ l: 576,w: 120,h: 140,wt: 60000 }),true]);
			say.style.minHeight='';
			tests.forEach(function(a){ words(a[0],fit(a[0],a[1]),tieCount(a[0]),a[1]);most=Math.max(most,say.offsetHeight);});
			say.style.minHeight=most+'px';
			words(now,fit(now,covered),tieCount(now),covered);
		}
		radios.forEach(function(e){ e.addEventListener('change',function(){
			if(!e.checked) return;
			if(e.value==='own'){ now=mine||(mine=own(now));covered=false;}else { now=byId[e.value];covered=!!now.cover;}
			show('drop');
		});});
		cov.addEventListener('change',function(){ covered=cov.checked;show('drop');});
		sliders.forEach(function(e,i){ e.addEventListener('input',function(){
			var p={ l: now.l,w: now.w,h: now.h,wt: now.wt };p[SL[i][0]]=+e.value;mine=now=own(p);show('slide');
		});});
		level();show();
		var lastW=box.clientWidth;
		function resized(){ if(box.clientWidth===lastW) return;lastW=box.clientWidth;level();if(sc){ view();dims();} }
		if(root.ResizeObserver) new root.ResizeObserver(resized).observe(box);else root.addEventListener('resize',resized);
		if(doc.fonts&&doc.fonts.ready) doc.fonts.ready.then(level);
		// set down once more the first time it is seen
		if(root.IntersectionObserver&&!(still&&still.matches)){
			var io=new root.IntersectionObserver(function(es){ if(es.some(function(e){ return e.isIntersecting;})){ io.disconnect();if(!raf) show('drop');} },{ threshold: 0.6 });
			io.observe(stage);
		}
	}
	api.mount=mount;
	function start(){ [].forEach.call(doc.querySelectorAll('[data-live-deck]'),function(b){ mount(b,{ pick: b.getAttribute('data-live-deck'),base: b.getAttribute('data-base')||'',fine: b.getAttribute('data-fine')!=='off' });});}
	if(doc.readyState==='loading') doc.addEventListener('DOMContentLoaded',start);else start();
})(typeof window!=='undefined'?window:this);
