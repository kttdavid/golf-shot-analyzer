window.GLZ={
'smash factor':['擊球效率（Smash factor）','球速除以桿頭速度，看你把桿頭的力量傳給球傳了多少。數字越高，代表打得越紮實。','開球木桿約 1.45–1.50，鐵桿約 1.30–1.38',['擊球效率','Smash factor']],
'ball speed':['球速','球離開桿面那一瞬間的速度，是決定距離最重要的數字。','桿頭速度越快、打得越正，球速就越高',['球速']],
'club speed':['桿頭速度','擊球那一瞬間桿頭的速度。','因人而異，一般來說越快，潛在的距離越遠',['桿頭速度']],
'launch angle':['發射角','球剛離開桿面時，往上飛的角度。太低，球留不住在空中；太高，球會飄起來、損失距離。','開球木桿大約 10–15°（要看速度）',['發射角']],
'spin rate':['轉速','球的倒旋有多快（rpm）。轉太多，球會往上爬、飛不遠；轉太少，球會很快掉下來。','開球木桿大約 2,000–2,800 rpm',['轉速']],
'spin axis':['旋轉軸','球旋轉軸的傾斜角度，決定球會拐多少彎。往左傾球就往左拐彎，往右傾就往右拐彎（右手打）。','接近 0° 就是直球',['旋轉軸']],
'face angle':['桿面角度','擊球瞬間桿面對著哪個方向，跟目標比起來是偏左還是偏右。它是決定球往哪起飛最大的因素。','',['桿面角度']],
'club path':['桿頭路徑','擊球瞬間桿頭往哪個方向走：由內向外，還是由外向內。路徑和桿面角度的差距，會讓球產生弧度。','',['桿頭路徑']],
'attack angle':['入射角','擊球瞬間桿頭是往上掃還是往下壓。鐵桿往下壓才能把球壓好；開球木桿往上掃，距離會更遠。','開球木桿略微往上，鐵桿往下',['入射角']],
'dispersion':['落點分散','球落在左右、遠近各處的散開程度。越集中，代表越穩定。','越小越好',['落點分散']],
'carry':['飛行距離（Carry）','球在空中飛到落地的距離，不算落地後滾的。要過水池、沙坑時，看的就是這個數字。','每支桿的飛行距離都要清楚',['飛行距離','Carry']],
'total distance':['總距離','飛行距離再加上落地後滾的距離。','會受天氣和草況影響',['總距離']],
'apex':['最高點','球飛行軌跡最高的位置。','最高點越高，球落地越容易停得住',['最高點']],
'offline':['左右偏差','球最後落在目標線的左邊或右邊多遠。','越接近 0 越好',['左右偏差']],
'dynamic loft':['動態仰角','擊球瞬間桿面實際的仰角（相對於水平面）。這跟桿頭上標的角度可能不一樣。','太大球會飛太高，太小球會飛太低',['動態仰角']],
'spin loft':['倒旋角','桿頭走的方向和桿面朝的方向之間的夾角。倒旋角越大，轉速越高，擊球效率也越低。','倒旋角越小，壓得越紮實，轉速也越低',['倒旋角']],
'face to path':['桿面與路徑夾角','桿面朝的方向，和桿頭走的方向差多少。球打在甜蜜點時，球會怎麼拐彎，就看這個數字。','接近 0° 弧度就小。負值往左拐彎，正值往右拐彎（右手打）',['桿面與路徑夾角']],
'launch direction':['發射方向','球一開始往哪飛，是目標的左邊還是右邊。它大部分跟著桿面角度走。','接近 0° 就是直直朝目標飛',['發射方向']],
'dynamic lie':['動態桿身傾角（Dynamic lie）','擊球瞬間桿身和地面的角度。如果跟球桿原本的 lie 角不一樣，跟端或趾端會先吃地，球就會往左或往右跑。','主要用在球桿調校',['動態桿身傾角','Dynamic lie']],
'impact height':['擊球點高低','球打在桿面中心的上面還是下面。開球木桿打高一點轉速會低，打低一點轉速會高。','越接近中心越好',['擊球點高低']],
'impact offset':['擊球點左右偏移','球打在桿面偏趾端還是偏跟端。打到跟端的球通常往右拐彎，打到趾端的球往左拐彎（右手打）。','越接近中心越好',['擊球點左右偏移']],
'strike spot':['擊球點位置','球打在桿面上離中心有多遠（高低和趾跟一起看）。打在中心，球速最快。','職業球員每一球大約都在 4 mm 以內',['擊球點位置']],
'gear effect':['齒輪效應（Gear effect）','沒打在中心時，桿面會稍微扭一下，帶出側旋。打到趾端的球往左拐彎，打到跟端的球往右拐彎（右手打）。木桿的影響更明顯。','偏離中心越少，齒輪效應越小',['齒輪效應','Gear effect']],
'low point':['最低點','你揮桿弧線最低的位置。在球之後（A），代表鐵桿是先壓到球、打得乾淨；在球之前（B），就容易先打到地。','鐵桿：最低點要在球之後',['最低點']],
'swing direction':['揮桿方向','從上方看，你整個揮桿的圓弧指向哪裡，偏目標左邊還是右邊。它跟桿頭路徑不一樣，桿頭路徑只看擊球那一瞬間。','鐵桿的中性值大約偏左 3–4°，開球木桿大約偏右 2°',['揮桿方向']],
'swing plane':['揮桿平面','桿頭走的那個圓有多陡或多平，是跟地面比起來的角度。','職業球員的參考：開球木桿約 45–50°，7 號鐵約 55–63°',['揮桿平面']],
'swing radius':['揮桿半徑','桿頭走的弧線有多大，從揮桿的中心量到桿頭。桿子越長，弧線越大。','挖起桿約 34–36 吋，7 號鐵約 38–40.5 吋，開球木桿約 50–55 吋',['揮桿半徑']],
'landing angle':['落地角','球掉下來的角度。角度越陡，落地後彈跳和滾動越少。','45° 以上，上果嶺的球最容易停住',['落地角']],
'hang time':['滯空時間','球在空中停留的秒數。','滯空時間短一點，逆風時比較有利',['滯空時間']],
'curve':['球路弧度','球在空中往左右拐了多少彎。','左拐、右拐都要會打，遇到藏在邊邊的旗桿才攻得到',['球路弧度']],
'carry side':['落地左右位置（Carry side）','球落地的位置，離目標線左邊或右邊多少碼。','越接近 0，瞄得越準',['落地左右位置','Carry side']],
'total side':['最終左右位置（Total side）','球滾完停下來的位置，離目標線左邊或右邊多少碼。','越接近 0，瞄得越準',['最終左右位置','Total side']],
'smash index':['擊球效率指數（Smash index）','這一桿打得多紮實：拿你的擊球效率，跟這支桿的最佳值比。100% 是最完美。','每少 1%，飛行距離大約少 1.2%',['擊球效率指數','Smash index']],
'spin index':['轉速指數（Spin index）','以你這樣的揮桿來說，球該有的轉速你有沒有拿到。100% 就是剛剛好。','高於 100% 是轉速偏多，低於 100% 是轉速不夠',['轉速指數','Spin index']],
'low point distance':['最低點位置','你揮桿的最低點離球多遠，是在球前面還是後面。A 代表在球之後，B 代表在球之前。','鐵桿：最低點在球之後（A）',['最低點位置']],
'low point height':['最低點高度','你揮桿的最低點，比地面線高還是低多少。D 是在地面線以下，U 是在上面。','太低會挖到地，太高會削到球頂',['最低點高度']],
'low point side':['最低點左右位置','你揮桿的最低點在目標線的左邊（L）還是右邊（R）。它可以幫忙解釋你的桿頭路徑。','越靠近目標線越好',['最低點左右位置']]
};

/* ===== i18n: English <-> Traditional Chinese (runtime text translation) ===== */
(function(){
var LANG='en';try{LANG=localStorage.getItem('gsa_lang')||'en'}catch(e){}
window.LANG_GET=function(){return LANG};

/* ---- terms ---- */
var TN={'strike spot':'擊球點位置','strike quality':'擊球品質','strike spot (centeredness)':'擊球點位置','strike height':'擊球點高低','face angle':'桿面角度','club path':'桿頭路徑','face to path':'桿面與路徑夾角','attack angle':'入射角','dynamic loft':'動態仰角','club speed':'桿頭速度','spin loft':'倒旋角','swing direction':'揮桿方向','low point distance':'最低點位置','low point':'最低點位置','swing plane':'揮桿平面','swing radius':'揮桿半徑','launch direction':'發射方向','launch angle':'發射角','spin rate':'轉速','spin axis':'旋轉軸','carry':'飛行距離','apex':'最高點','landing angle':'落地角','curve':'球路弧度','dispersion':'落點分散','smash factor':'擊球效率','ball speed':'球速','offline':'左右偏差','landing':'落點','direction':'方向','height':'高度','distance':'距離'};
function tn(s){var k=String(s).toLowerCase();return TN[k]||s}
var SIDE={left:'左',right:'右'};
function side(s){return SIDE[s]||s}
var SHAPE={Straight:'直球',Draw:'Draw',Fade:'Fade',Slice:'Slice',Hook:'Hook',Push:'Push',Pull:'Pull','Push draw':'Push draw','Pull fade':'Pull fade','Right miss':'右側失誤','Left miss':'左側失誤','On target':'落在目標上'};
var SPIN={'draw spin':'Draw 方向的旋轉','fade spin':'Fade 方向的旋轉','straight spin':'接近直球的旋轉'};
var HGT={low:'偏低',medium:'中等',high:'偏高'};
var LVN={'Beginner':'初學者','20+ handicap':'20+ 差點','10–19 handicap':'10–19 差點','Single digit':'個位數差點','Tour level':'職業球員'};
var CLUBPAT=[[/^(\d) iron$/i,function(m){return m[1]+' 號鐵桿'}],[/^(\d) wood$/i,function(m){return m[1]+' 號木桿'}],[/^(\d) hybrid$/i,function(m){return m[1]+' 號混合桿'}],[/^driver$/i,function(){return '開球木桿'}],[/^pw$/i,function(){return 'PW 挖起桿'}],[/^gw$/i,function(){return 'GW 挖起桿'}],[/^aw$/i,function(){return 'AW 挖起桿'}],[/^sw$/i,function(){return 'SW 挖起桿'}],[/^lw$/i,function(){return 'LW 挖起桿'}]];
function club(s){for(var i=0;i<CLUBPAT.length;i++){var m=String(s).trim().match(CLUBPAT[i][0]);if(m)return CLUBPAT[i][1](m)}return EX[s]||s}
var N='(-?[+\\u2212\\-]?\\d+(?:\\.\\d+)?)';

/* ---- exact strings ---- */
var EX={
'Too much data?':'數據太多、看不懂？','We turn it into insight.':'我們把它變成洞察。',
'Upload up to 12 screenshots to see what your shot data says.':'上傳最多 12 張截圖，分析你的擊球數據。',
'Tap or drag screenshots here':'點選或拖曳截圖到這裡',
'Trackman, GSPro, Garmin, Foresight and other launch monitors':'Trackman、GSPro、Garmin、Foresight 等擊球監測儀',
'Quick setup':'快速設定','(the defaults are fine if you’re not sure)':'（不確定的話，用預設值就可以）',
'Handicap':'差點','0–9 handicap':'0–9 差點','10–19 handicap':'10–19 差點','20+ handicap':'20+ 差點','Beginner':'初學者',
'Swing':'揮桿','Right-handed':'右手球員','Left-handed':'左手球員','Club':'球桿','Choose a club':'選擇球桿',
'Driver':'開球木桿','Fairway wood':'球道木桿','Hybrid':'混合桿','Long iron (3–4)':'長鐵桿（3–4 號）','Mid iron (5–7)':'中鐵桿（5–7 號）','Short iron (8–PW)':'短鐵桿（8 號–PW）','Wedge':'挖起桿',
'Goal':'目標','Hit my normal shot':'照平常的方式打','A specific ball flight':'特定的球路','My normal shot':'我的正常球路','Specific ball flight':'特定球路','Shape':'球路形狀','Any':'不限','Straight':'直球','Draw':'Draw','Fade':'Fade',
'Height':'高度','Low':'低','Mid':'中','High':'高',
'What’s your handicap level?':'你的差點水準是？','Single digit (0–9)':'個位數（0–9）','About 10':'約 10','About 20':'約 20','Beginner / new to golf':'初學者 / 剛接觸高爾夫','Not sure':'不確定',
'No exact number needed. This only sets how strict the targets are.':'不需要精確數字，這只是用來決定目標的嚴格程度。',
'Which hand do you swing with?':'你用哪一手揮桿？','What club are you using?':'你用的是哪支球桿？',
'What are you trying to do?':'你想做到什麼？','Hit my normal shot at the target':'照平常的方式打，瞄準目標','Hit a specific ball flight':'打出特定的球路','Just analyze, I’m not sure':'先分析就好，我不確定',
'Shot shape (optional)':'球路形狀（可不選）','Height (optional)':'球彈道高度（可不選）',
'Analyze my game →':'分析我的球 →','Thinking it through…':'分析中…','Following the same steps a golf pro would.':'依照球場教練會用的相同步驟。','Reading your shots…':'正在讀取你的擊球…','This can take a minute or two.':'這可能需要一兩分鐘。',
'Checking what repeats':'檢查哪些結果會重複','One-sided misses, two-sided misses and shot-to-shot changes':'檢查單邊失誤、雙邊失誤與逐球變化','Connecting results to measured factors':'把球路結果連到實測因素','Looking for the clearest explanation':'尋找最清楚的解釋','The measured results are steady':'實測結果穩定','Measured club data is steady for your level':'桿頭數據的穩定度符合你的程度','Not enough club data shown':'沒有足夠的桿頭數據',
'Your game,':'你的球技，','decoded':'完整解讀','New to golf data?':'第一次看高爾夫數據？','Tap any':'點選任何','underlined term':'有底線的詞','to see what it means in plain English.':'就能看到白話解釋。',
'Ball-flight assessments':'球路評估','See official consistency checks':'查看正式穩定度檢查','Checking the ball-flight measurements in your session.':'正在檢查這組球的球路量測。','Your clubs':'球桿組合',
'What should you work on?':'接下來該改善什麼？',
"Let's break it down":'一起看看擊球細節',
'What the measurements show':'量測結果說明了什麼？',
'Keep reading to see the measurements behind your priorities.':'繼續往下看，了解各項改善重點的量測依據。',
'Want to know how to improve?':'想知道如何改善？',
'Measurement coverage and limits':'量測涵蓋範圍與限制',
'Glossary':'詞彙表','Understand your golf data':'了解你的高爾夫數據',
'Contact & speed':'擊球點與速度','Horizontal delivery':'水平方向的擊球條件','Vertical delivery':'垂直方向的擊球條件',
'Average unavailable.':'沒有可用的平均值。','Swing geometry measurements':'揮桿幾何量測',
'Tap any shot to view its measurements.':'點選任一球查看量測。',
'Ball flight':'球路','Impact factors':'擊球因素','Swing geometry':'揮桿幾何','Understanding results':'理解評估結果',
'Shots summary':'本次擊球摘要','What you do well':'你做得不錯的地方','✅ What you do well':'✅ 你做得不錯的地方','💪 These are real strengths. Nice work, this is a great base to build on.':'💪 這些是你真正的優點，做得很好，這是很棒的基礎。',
'What should I improve?':'我應該改善什麼？','What to work on':'接下來要改進的','Unusual misses':'不尋常的失誤','Unusual miss':'不尋常的失誤','Important misses from this session that do not yet define your usual pattern.':'這次出現、但還不能代表你平常球路的重要失誤。','One shot that stands out from an otherwise stable pattern.':'這球和你這次大多數的球明顯不同。','What may explain this shot':'這球為什麼會打偏？','Good news: just one thing to focus on.':'好消息：只需要專注在一件事。','Start with the ball-flight result. The measured factors below explain why it may be happening.':'先看球實際飛成什麼樣；下面的實測因素會解釋可能原因。',
'The numbers:':'數據：','Why it matters:':'為什麼重要：','🎯 Your goal:':'🎯 你的目標：','Let’s break it down':'一步步拆解',
'Where your shots landed':'落點分布裡','Target line':'目標線',
'Shaded zone':'陰影區',
'Hover over or tap a dot to see what kind of shot it was.':'將滑鼠移到圓點上或點一下，可以看到那一球的類型。',
'Oval = the area that holds all of your shots. The smaller the oval, the tighter your group.':'橢圓 = 涵蓋你所有球的區域。橢圓越小，球越集中。',
'What your shots are telling us':'從球路看出什麼','What may be causing your ball flight':'哪些桿頭數據可能和這個球路有關','Below are the club numbers most likely linked to the ball-flight issues above.':'這些桿頭數據可能解釋上面的球路問題。','Priority 1':'優先重點 1','Priority 2':'優先重點 2','Why it matters here:':'可能怎麼影響球路：','Key example:':'其中一球：','See other measurements':'查看其他量測數據','See the evidence behind each practice priority.':'查看每項優先練習重點背後的證據。',
'🧭 Where it starts':'🧭 起飛方向','↪️ How it curves':'↪️ 球路弧度','🎯 Where it finishes':'🎯 落點','📈 How high it flies':'📈 彈道高度',
'On track':'達標','Profile only':'球路輪廓','Needs attention':'需要留意','Consistency problem':'穩定度問題','Pattern problem':'固定問題','Pattern and consistency problem':'固定與穩定度問題','Just observing':'僅供觀察',
'Direction':'方向','Distance':'距離','Average carry:':'平均飛行距離：','Your ball flight height':'你的彈道高度','usual height for this club':'這支球桿的一般高度',
'Flight height is just right':'彈道高度剛好','Flight height just right':'彈道高度剛好','Your ball flight is a bit high':'你的球飛得有點高','Your ball flight is a bit low':'你的球飛得有點低','Flies a bit low':'飛得有點低','Flies a bit high':'飛得有點高',
'Steady height':'高度穩定','Height is not steady':'高度不穩定','Height varies a little':'高度略有變化','Height varies quite a bit':'高度變化較大','Curve changes too much shot to shot':'每球的彎曲方向或幅度差異太大','Start direction is not steady':'起飛方向不穩定','Starts near the target line':'大多在目標線附近起飛','Misses on both sides':'左右兩邊都有失誤','Finish direction is not steady':'落點方向不穩定','Mostly finishes near the target':'大多落在目標附近','Carry distance is not steady':'飛行距離不穩定','Carry distance is steady':'飛行距離穩定',
'Start closer to the target line':'讓球更接近目標線起飛','Stabilize your curve':'讓球路弧度更穩定','Limit your curve':'減少球路的彎曲幅度','Stabilize your start line':'穩定起飛線','Bring your start line back to target':'把起飛線帶回目標','Make your carry more repeatable':'讓飛行距離更穩定','Tighten your landing pattern':'縮小落點範圍','Reduce your left misses':'減少左側失誤','Reduce your right misses':'減少右側失誤','Stabilize your flight height':'讓彈道高度更穩定','Improve strike quality':'改善擊球品質','Raise your flight':'提高彈道','Lower your flight':'降低彈道','Raise and stabilize your flight':'提高並穩定彈道','Lower and stabilize your flight':'降低並穩定彈道','Improve this result':'改善這項結果',
'Impact factors consistency':'擊球因素的穩定度','Impact factors: average and consistency':'擊球因素：平均位置與穩定度','From result to cause':'從結果找原因',
'The numbers that went over their limit are marked below.':'超出上限的數字會標在下方。',
'Average:':'平均：','Consistency:':'穩定度：','Excellent':'優秀','Good':'良好','Fair':'尚可','Needs work':'待加強','Not shown':'未顯示','Excellent ':'優秀',
'Steady, but off target':'穩定，但偏離目標',
'Strike spot':'擊球點位置','Horizontal strike spot':'水平擊球點位置','Vertical strike spot':'垂直擊球點位置','Club speed':'桿頭速度','Face angle':'桿面角度','Club path':'桿頭路徑','Face to path':'桿面與路徑夾角','Dynamic loft':'動態仰角','Attack angle':'入射角','Spin loft':'倒旋角',
'Average position:':'平均位置：','Average assessment:':'平均位置判斷：','Consistency rating:':'穩定度評級：','Target:':'目標：',
'Too far toward the toe':'平均太偏趾端','Too far toward the heel':'平均太偏跟端','Too low on the face':'平均擊球點太低','Too high on the face':'平均擊球點太高','Centered horizontally':'水平方向在中心範圍內','Centered vertically':'垂直方向在中心範圍內','Inside the typical range':'平均值在一般範圍內','Average target depends on the intended shot.':'適合的平均值會隨你想打的球路而變。','Average target depends on the player and club.':'平均值的目標要依球員與球桿決定。',
'Inside the driver strike zone':'在一號木的理想擊球區域內','Driver target: 6 mm heel to 12 mm toe':'一號木目標：偏跟端 6 mm 至偏趾端 12 mm','Driver target: face centre to 12 mm high':'一號木目標：桿面中心至偏高 12 mm','Move average strike into the driver target zone: centre to slightly high and toe-side.':'把平均擊球點移進一號木目標區：中心至略高、略偏趾端。',
'Swing direction':'揮桿方向','Low point distance':'最低點位置','Swing plane':'揮桿平面','Swing radius':'揮桿半徑','Curve':'球路弧度','Landing':'落點',
'What do these mean?':'這些是什麼意思？','Possible causes to look at':'可以留意的可能原因','Clues, not proof.':'這些是線索，不是證據。','No club-level data detected.':'沒有偵測到桿頭層面的數據。',
'The ± number is your biggest miss from your own average, so smaller is steadier. Average shows where you are on average: steady is only good if the average is in the right place.':'± 數字是你離自己平均值最遠的一球，所以數字越小越穩定。平均值顯示你平均的位置：穩定只有在平均值落在對的位置才算好。',
' One club speed outlier (a swing far off the rest) was left out.':' 有一次桿頭速度與其他差太多（一次異常的揮桿），已排除在外。',
' With several clubs, it shows your least steady club.':' 有多支球桿時，顯示最不穩定的那一支。',
'The ± number is your biggest miss from your own average, so smaller is steadier. Average shows where you are on average: steady is only good if the average is in the right place. With several clubs, it shows your least steady club.':'± 數字是你離自己平均值最遠的一球，所以數字越小越穩定。平均值顯示你平均的位置：穩定只有在平均值落在對的位置才算好。有多支球桿時，顯示最不穩定的那一支。',
'Glossary: what do these numbers mean?':'詞彙表：這些數字是什麼意思？','← Analyze new shots':'← 分析新的擊球','Got it':'知道了',
'Shot landing positions':'球的落點位置','Side view of ball flight':'球飛行的側視圖','Practice range view of your shots':'練習場視角的擊球',
'Your results are steady, so there is no problem to trace.':'你的結果很穩定，沒有需要追查的問題。',
'Your results match what you wanted and are steady, so there is no problem to trace.':'你的結果符合你的目標而且很穩定，沒有需要追查的問題。',
' The rings below still show how steady each number is.':' 下方的圓環仍然顯示每個數字有多穩定。',
'Your results are steady, so there is no problem to trace. The rings below still show how steady each number is.':'你的結果很穩定，沒有需要追查的問題。下方的圓環仍然顯示每個數字有多穩定。',
'Your results match what you wanted and are steady, so there is no problem to trace. The rings below still show how steady each number is.':'你的結果符合你的目標而且很穩定，沒有需要追查的問題。下方的圓環仍然顯示每個數字有多穩定。',
'No priorities this time':'這次沒有需要優先改進的項目','Your priority':'你的優先改進項目','No clear problem from this sample':'這組數據沒有明確問題','No repeatable problem from this sample':'這組數據沒有重複出現的問題','The important miss is shown separately because it does not yet define your usual pattern.':'重要失誤已另外列出，因為它還不能代表你平常的球路。','The measured results are usable and repeatable enough for this sample.':'這組實測結果目前有足夠的可用性和重複性。','No measured club factor clearly stands out behind the result.':'沒有哪一項實測桿頭因素明顯突出到足以解釋這個結果。','There are no club numbers in this CSV, so we can show what the ball did but cannot trace it back to a measured cause.':'這份 CSV 沒有桿頭數據，所以可以描述球的結果，但無法追到實測原因。','Clear signal':'訊號明確','Mixed signal':'訊號混合','Early clue':'初步線索','Clear':'清楚','Mixed':'混合','Possible':'可能','Unclear':'不明確','Your usual pattern':'你平常的模式','Notable-shot result':'值得留意的單球結果','Why that shot happened':'這球為什麼會這樣','Your focus':'你的重點','This report shows what the ball is doing first, then the measured factors that may explain it. A coach can help you decide how to change the swing.':'這份報告先說明球實際在做什麼，再列出可能解釋它的實測因素。教練可以幫你決定揮桿要怎麼改。','Keep this pattern as your baseline and check it again after your next practice.':'把這個球路保留作為基準，下次練習後再檢查一次。',
'One right-start miss':'一次偏右起飛失誤','One left-start miss':'一次偏左起飛失誤','The ball started well away from the target line and finished outside the target zone.':'這球的起飛方向明顯偏離目標線，而且最後落在目標區外。',
'Limited carry data':'飛行距離資料有限','Carry is worth watching':'飛行距離值得再觀察','More comparable height readings are needed.':'需要更多可比較的高度讀數。','Confirm the club to compare these heights with its usual range.':'確認球桿後，才能和這支球桿的一般彈道高度比較。',
'One unusually low shot':'有一球飛得特別低','No practice priority stands out in this sample':'這組數據暫時沒有明確的練習重點','See the unusual shot below for the clearest observation.':'可查看下方最值得留意的一球。','Use these shots as a baseline for your next session.':'這組球可以當作下次練習的比較基準。','Use club from CSV':'使用 CSV 的球桿名稱','See the evidence behind each practice priority.':'查看每項練習重點的量測依據。','Some shots finish outside the target zone':'部分球落在目標區外','Limited landing data':'落點資料有限','Make contact closer to the centre':'把擊球點移近桿面中心','Move toward the driver strike zone':'把擊球點移近一號木目標區',
'One costly low-flight miss':'一次代價明顯的低飛失誤','Low-flight misses are emerging':'低飛失誤開始出現','Low-flight misses keep repeating':'低飛失誤持續重複','One unusually high-flight miss':'一次異常高飛失誤','High-flight misses are emerging':'高飛失誤開始出現','High-flight misses keep repeating':'高飛失誤持續重複','One costly short-carry miss':'一次代價明顯的短距離失誤','Short-carry misses are emerging':'短距離失誤開始出現','Short-carry misses keep repeating':'短距離失誤持續重複','One big right-curve miss':'一次明顯右曲失誤','Right-curve misses are emerging':'右曲失誤開始出現','Right-curve misses keep repeating':'右曲失誤持續重複','One big left-curve miss':'一次明顯左曲失誤','Left-curve misses are emerging':'左曲失誤開始出現','Left-curve misses keep repeating':'左曲失誤持續重複','One big right miss':'一球明顯偏右','Right misses are emerging':'右側失誤開始出現','Right misses keep repeating':'右側失誤持續重複','One big left miss':'一球明顯偏左','Left misses are emerging':'左側失誤開始出現','Left misses keep repeating':'左側失誤持續重複','One shot started well right':'有一球明顯偏右起飛','Right-start misses are emerging':'偏右起飛失誤開始出現','Shots keep starting right':'球持續偏右起飛','One shot started well left':'有一球明顯偏左起飛','Left-start misses are emerging':'偏左起飛失誤開始出現','Shots keep starting left':'球持續偏左起飛','One costly ball-speed loss':'一次代價明顯的球速損失','Ball-speed losses are emerging':'球速損失開始出現','Ball-speed losses keep repeating':'球速損失持續重複',
'Peak height and other flight-height results were unusually low on the same shot.':'同一球的最高點和其他彈道高度結果都異常偏低。','Peak height and other flight-height results were unusually high on the same shot.':'同一球的最高點和其他彈道高度結果都異常偏高。','This shot lost meaningful carry compared with your usual result.':'這球的飛行距離明顯少於你平常的結果。','The shot curved strongly and finished on the same side.':'這球明顯彎向一側，而且最後也落在同一側。','The shot finished well outside the target zone.':'這球的落點明顯偏離目標區。','The ball started well away from the target line.':'這球的起飛方向明顯偏離目標線。','Ball speed dropped even though club speed stayed near your normal range.':'桿頭速度仍接近平常範圍，但球速明顯下降。','Seen once in this session — watch whether it repeats.':'這次只出現一次，下次練習可以留意。','Seen twice in this session — this may be an emerging pattern.':'這次出現兩球，可能正在形成一個模式。','This result repeats often enough to treat as a pattern.':'這個結果出現得夠頻繁，可以視為重複模式。','The exact cause is not clear from the measured club data.':'目前的桿頭量測數據不足以確定原因。','The impact reading and smash factor do not fully agree, so the exact contact explanation is uncertain.':'擊球點讀數和擊球效率並不完全一致，因此目前不能確定接觸原因。','One-shot events are shown separately and are not treated as your usual pattern unless they repeat.':'單球事件會另外顯示；除非再次出現，否則不會當成你平常的模式。',
'Your numbers meet your goal. Keep doing what you are doing.':'你的數字達到目標，繼續保持。',
'Nothing needs fixing right now. Keep doing what you are doing, and run another set of shots after your next practice to check it holds.':'目前沒有需要修正的地方。繼續保持，下次練習後再分析一組球，確認狀態有維持。',
'We found nothing to fix in the data we could read, but we could not check everything, so share more shots next time.':'在我們讀得到的數據裡沒有發現需要修正的地方，但有些項目無法檢查，下次請提供更多球。',
'Please find a coach, or a club fitter if your equipment may be part of it, to help you improve these numbers. This report shows what to work on; a professional can show you how.':'請找教練（如果可能與球具有關，也可以找球桿調校師）幫你改善這些數字。這份報告告訴你該改進什麼，專業人士才能教你怎麼做。',
'🌱 You already have solid pieces in your game. A small, steady improvement here goes a long way, so be proud of what you did today and enjoy the next round.':'🌱 你的球技已經有很扎實的部分。在這裡一點一滴穩定進步就會有很大的幫助，為今天的努力感到驕傲，好好享受下一場球吧。',
'How sure are we?':'我們有多確定？','(tap to see)':'（點選查看）',
'Assessing ball flight':'評估球路','Direction, height and distance':'方向、高度與距離',
'Checking your measurements':'檢查你的量測數據','Average positions and shot-to-shot consistency':'平均位置與每球的穩定度',
'Choosing your next-session focus':'找出下次練習重點','A practical goal based on your readings':'根據實測數據設定可行目標',
'Goal: No height goal (compared with the usual range)':'目標：沒有設定高度目標（與一般範圍比較）',
'Not enough landing data to judge direction':'落點數據不足，無法判斷方向',
'Direction, shape and distance':'方向、球路與距離','Face, path, attack angle and loft':'桿面、路徑、入射角與仰角','Against your club speed':'與你的桿頭速度比較','Repeating misses and shot-to-shot changes':'重複出現的失誤和每球之間的變化','Against your handicap level':'與你的差點水準比較',
'Evaluating your ball flight':'評估你的球飛行','Evaluating your club data':'評估你的桿頭數據','Checking flight height':'檢查彈道高度','Looking for patterns':'尋找固定的模式','Testing your impact factors':'檢驗你的擊球因素',
'Looking for a pattern or a consistency problem':'尋找固定問題或穩定度問題','Searching swing geometry for clues':'在揮桿軌跡中尋找線索','Choosing your top priorities':'挑選最優先的改進項目','Matching what we found to your goal':'把發現的結果對照你的目標',
'No height data in these numbers':'這些數字裡沒有高度數據','Results match your goal and are steady':'結果符合你的目標而且穩定','All steady for your level':'以你的水準來看都很穩定','Not enough impact data shown':'顯示的擊球數據不足','Nothing stands out in the swing movements':'揮桿動作中沒有特別突出的地方','Not needed, nothing is shaky':'不需要，沒有不穩定的項目',
'None detected':'沒有偵測到','Preparing your photos…':'正在處理你的照片…','Trying once more…':'再試一次…','Double-checking a height reading…':'再次確認高度數字…',
'AI analysis only runs when this page is opened inside Claude while signed in. A normal browser cannot run it yet.':'AI 分析只能在登入 Claude 後，從 Claude 裡開啟這個頁面才能執行。一般瀏覽器目前還不行。',
'AI analysis isn’t available in this view. Open the page from the Claude app while signed in.':'這個畫面無法使用 AI 分析。請登入後從 Claude App 開啟此頁面。',
'Image analysis isn’t enabled for this view.':'這個畫面未開啟圖片分析功能。',
'No shot data could be read from these screenshots.':'無法從這些截圖讀到任何擊球數據。',
'Not needed':'不需要','Choose a club to continue':'請先選擇球桿',' · choose a club to continue':' · 請先選擇球桿',
'EN':'EN','Good to know: ':'小提醒：',
'Shorter bar = more repeatable. Black line = goal for your level.':'長條越短 = 越穩定。黑線 = 你這個水準的目標。',
'How steady each one is, compared with players at your level.':'與你同水準的球員相比，每一項有多穩定。',
'How steady each of your important club data metrics is, compared with players at your level. Fuller bar = steadier.':'與你同水準的球員相比，每一項重要桿頭數據有多穩定。長條越滿 = 越穩定。',
'View from behind you. Curves are sketched from each shot’s start direction, landing spot and height. Green lane = on-target zone.':'從你身後看的視角。球路是依每一球的起飛方向、落點和高度畫出的示意圖。綠色區域 = 命中目標範圍。',
'Too few shots carried the same distance, so the distance is not steady.':'飛行距離一致的球太少，所以距離不穩定。',
'Goal: at least 7 of every 10 shots within ±5% of your average carry':'目標：每 10 球至少有 7 球落在平均飛行距離的 ±5% 以內',
'The amount of curve changes from shot to shot':'每一球的弧度大小都在變',
'Misses to the right':'向右失誤','Misses to the left':'向左失誤','Nicely on target':'很準地命中目標','Results are a bit all over the place':'結果有點分散','Mostly on target':'大多命中目標',
'Needs improvement':'需要改進','No usable shot data':'沒有可用的擊球數據',
'Reading screenshots':'正在讀取截圖','Language':'語言'
};

/* ---- long exact strings ---- */
EX['± is how far your worst shot sits from your average. Limit is what players at your level stay within. Next level is the number to reach to move up. Face to path = face angle minus club path, and spin loft = dynamic loft minus attack angle. They can wobble even when face and path look steady, which moves your landing spot side to side.']='± 是你最差的一球離你平均值有多遠。上限是與你同水準的球員能維持的範圍。下一級是你要達到才能升級的數字。桿面與路徑夾角 = 桿面角度減去桿頭路徑，倒旋角 = 動態仰角減去入射角。即使桿面和路徑各自看起來很穩，它們也可能會晃動，讓你的落點左右移動。';
EX['Shaded zone = plus or minus 5% of the carry distance of each shot']='陰影區 = 每一球飛行距離的 ±5%';


/* ---- natural-wording overrides (native Taiwanese coach tone) ---- */
(function(o){for(var k in o)EX[k]=o[k]})({
'Upload up to 12 screenshots to see what your shot data says.':'上傳最多 12 張截圖，分析你的擊球數據。',
'Tap or drag screenshots here':'點一下，或把截圖拖進來',
'Trackman, GSPro, Garmin, Foresight and other launch monitors':'Trackman、GSPro、Garmin、Foresight 等雷達與模擬器',
'(the defaults are fine if you’re not sure)':'（不確定可先用預設值）',
'Swing':'慣用手','Right-handed':'右手打','Left-handed':'左手打','Choose a club':'選球桿',
'A specific ball flight':'想打特定的球路','Shape':'球路','Height':'高度',
'What’s your handicap level?':'你大概是什麼程度？','About 10':'差不多 10','About 20':'差不多 20','Beginner / new to golf':'新手 / 剛開始打','Not sure':'不確定',
'No exact number needed. This only sets how strict the targets are.':'不用很精準，這只是用來決定目標要抓多嚴。',
'Which hand do you swing with?':'你是右手打還是左手打？','What club are you using?':'你用的是哪支桿？',
'What are you trying to do?':'這次你想打出什麼？','Hit my normal shot at the target':'照平常的打法，瞄準目標打','Hit a specific ball flight':'打出特定的球路','Just analyze, I’m not sure':'先分析看看，我也不確定',
'Shot shape (optional)':'球路（可以不選）','Height (optional)':'彈道高度（可以不選）',
'Analyze my game →':'幫我分析 →','Thinking it through…':'正在幫你看…','Following the same steps a golf pro would.':'照著教練看球的流程，一步一步來。','Reading your shots…':'正在讀你的數據…','This can take a minute or two.':'大概要一兩分鐘，請稍等一下。',
'Your game,':'你的球路，','decoded':'一看就懂',
'New to golf data?':'第一次看這些數據嗎？','Tap any':'點一下任何','underlined term':'有底線的詞','to see what it means in plain English.':'，就會有白話的解釋。',
'💪 These are real strengths. Nice work, this is a great base to build on.':'💪 這些是你這次打得好的地方，繼續保持！',
'What to work on':'接下來的練習重點','Good news: just one thing to focus on.':'好消息：只要專心練一件事就好。','Good news: just two things to focus on.':'好消息：只要專心練兩件事就好。',
'Let’s break it down':'球路細節','Where your shots landed':'落點分布',
'Hover over or tap a dot to see what kind of shot it was.':'滑鼠移到圓點上（手機就點一下），可以看到那一球是什麼球路。',
'Oval = the area that holds all of your shots. The smaller the oval, the tighter your group.':'橢圓圈住你所有的球，圈越小，代表球越集中。',
'What your shots are telling us':'從球路看出什麼',
'Flight height is just right':'彈道高度剛剛好','Flight height just right':'彈道高度剛剛好','Steady height':'彈道高度很穩','Height varies a little':'彈道高度有點不穩','Height varies quite a bit':'彈道高度忽高忽低',
'Side view of ball flight':'彈道側視圖','Carry (yd)':'飛行距離（碼）','Peak height (ft)':'最高點（呎）',
'Club and club speed are needed to compare height.':'需要球桿種類和桿頭速度才能比較彈道高度。',
'Solid lines illustrate each shot using its peak height and carry. The green shade marks the medium-flight range at your average club speed.':'實線依照每球的最高點與飛行距離畫出示意彈道。綠色陰影標示依平均桿頭速度計算的中等球路高度範圍。',
'More readings needed to rate consistency':'需要更多讀值才能評估穩定度',
'Impact factors consistency':'擊球各項因素的穩定度','The numbers that went over their limit are marked below.':'超過上限的數字，下面會標出來。',
'Steady, but off target':'很穩，但平均偏掉了','Not shown':'沒讀到',
'The ± number is your biggest miss from your own average, so smaller is steadier. Average shows where you are on average: steady is only good if the average is in the right place.':'± 數字是離你自己平均最遠的那一球，數字越小越穩。平均則是看你平均落在哪：穩也要平均在對的位置才算數。',
' One club speed outlier (a swing far off the rest) was left out.':' 有一次桿頭速度和其他球差太多（一次異常的揮桿），已經排除。',
' With several clubs, it shows your least steady club.':' 有好幾支桿的時候，顯示最不穩的那一支。',
'The ± number is your biggest miss from your own average, so smaller is steadier. Average shows where you are on average: steady is only good if the average is in the right place. With several clubs, it shows your least steady club.':'± 數字是離你自己平均最遠的那一球，數字越小越穩。平均則是看你平均落在哪：穩也要平均在對的位置才算數。有好幾支桿的時候，顯示最不穩的那一支。',
'± is how far your worst shot sits from your average. Limit is what players at your level stay within. Next level is the number to reach to move up. Face to path = face angle minus club path, and spin loft = dynamic loft minus attack angle. They can wobble even when face and path look steady, which moves your landing spot side to side.':'± 是你最差的一球離平均有多遠。上限是同等級球友大多能做到的範圍。下一級是升一級要達到的數字。桿面與路徑夾角 = 桿面角度 − 桿頭路徑，倒旋角 = 動態仰角 − 入射角。就算桿面和路徑各自看起來都穩，這兩個差值還是可能在晃，落點就會左右亂跑。',
'Possible causes to look at':'可能的原因，一起來看看','Clues, not proof.':'這些只是線索，不是定論。','No club-level data detected.':'沒有讀到桿頭相關的數據。',
'Your results are steady, so there is no problem to trace.':'你的成績很穩，沒有需要追查的問題。',
'Your results match what you wanted and are steady, so there is no problem to trace.':'你的結果符合你想要的，而且很穩，沒有需要追查的問題。',
' The rings below still show how steady each number is.':' 下面的圓環還是會告訴你每一項有多穩。',
'Your results are steady, so there is no problem to trace. The rings below still show how steady each number is.':'你的成績很穩，沒有需要追查的問題。下面的圓環還是會告訴你每一項有多穩。',
'Your results match what you wanted and are steady, so there is no problem to trace. The rings below still show how steady each number is.':'你的結果符合你想要的，而且很穩，沒有需要追查的問題。下面的圓環還是會告訴你每一項有多穩。',
'No priorities this time':'這次沒有要優先練的項目','Your priority':'你的練習重點',
'Your numbers meet your goal. Keep doing what you are doing.':'你的數字都達標了，繼續保持！',
'Nothing needs fixing right now. Keep doing what you are doing, and run another set of shots after your next practice to check it holds.':'目前沒有要修的地方，繼續保持。下次練完再傳一組球上來，看看有沒有維持住。',
'We found nothing to fix in the data we could read, but we could not check everything, so share more shots next time.':'讀得到的數據裡沒看到要修的地方，但有些項目沒辦法檢查，下次多傳幾球吧。',
'Please find a coach, or a club fitter if your equipment may be part of it, to help you improve these numbers. This report shows what to work on; a professional can show you how.':'建議找教練（如果可能跟球具有關，也可以找球桿調校師）一起改善這些數字。這份報告告訴你該練什麼，怎麼練就交給專業的教練。',
'🌱 You already have solid pieces in your game. A small, steady improvement here goes a long way, so be proud of what you did today and enjoy the next round.':'🌱 你的球其實已經有不少扎實的地方。這裡只要一點一點穩定進步，成績會好很多。今天的努力值得驕傲，好好享受下一場球！',
'How sure are we?':'這份分析有多可靠？','How reliable is this analysis?':'這份分析有多可靠？','(tap to see)':'（點開來看）',
'Your usual shots':'你平常的球路','The unusual miss':'這次不尋常的失誤','What may have caused it':'這球可能的原因',
'Your next-session focus':'下次練習重點','Focus on:':'重點留意：','No single measured factor is clear yet.':'目前沒有單一明確的量測因素。','by stabilizing':'，先穩定','with higher':'，並提高','with lower':'，並降低','with more consistent':'，先穩定','with higher, more consistent':'，先提高並穩定','with lower, more consistent':'，先降低並穩定','with an in-to-out path and':'，使用由內向外的桿頭路徑，並讓','a face slightly right of target but closed to the path':'桿面稍微朝目標右側，但相對路徑關閉','a face slightly left of target but closed to the path':'桿面稍微朝目標左側，但相對路徑關閉','with an out-to-in path and':'，使用由外向內的桿頭路徑，並讓','a face slightly left of target but open to the path':'桿面稍微朝目標左側，但相對路徑打開','a face slightly right of target but open to the path':'桿面稍微朝目標右側，但相對路徑打開','by aligning':'，做法是讓','face and path near the target line':'桿面與路徑在目標線附近對齊','with a more neutral':'，並讓它更接近中性','with a more neutral, consistent':'，並讓它更接近中性且更穩定','face-to-path relationship':'桿面與路徑的關係','by moving face angle toward':'，做法是把桿面角度移向','by moving and stabilizing face angle around':'，做法是把桿面角度移向並穩定在','the intended start line':'預定的起飛線','the target line':'目標線','by moving club path toward':'，做法是把桿頭路徑移向','by moving and stabilizing club path around':'，做法是把桿頭路徑移向並穩定在','by improving':'，做法是改善','with a more repeatable':'，先穩定','low-point position and repeatability':'最低點位置和穩定度','strike spot':'擊球位置',
'Raise it.':'提高它。','Lower it.':'降低它。','Raise it and make it more consistent.':'提高它，先穩定。','Lower it and make it more consistent.':'降低它，先穩定。','Make it more consistent.':'讓它更穩定。','Make it less downward and more repeatable.':'讓它不要那麼向下，並提高穩定度。','Bring it closer to the target line and make it more repeatable.':'讓它更接近目標線，並提高穩定度。','Make it more repeatable so the curve is easier to control.':'提高穩定度，讓球的彎曲更容易控制。','Move contact toward the strike zone and make it repeatable.':'把觸球位置移向理想擊球區，並提高穩定度。','Make strike location more repeatable.':'讓擊球位置更穩定。','Improve its position and repeatability.':'改善它的位置和穩定度。','Make it more repeatable.':'提高它的穩定度。',
'We have enough shots to describe your usual pattern.':'這次的球數足以看出反覆出現的球路。','Most shots show a pattern, but one unusual miss changes part of this session.':'大部分球呈現相同模式，但有一個不尋常的失誤影響了這次結果。','There are not enough shots yet to be confident about your usual pattern.':'目前球數還不夠，無法很有把握地判斷你平常的模式。','This unusual miss is clear in the ball-flight data.':'這個不尋常的失誤在球飛行數據中很清楚。','The shot was unusual, but not every measurement tells the same story.':'這球明顯不同，但各項數據還不足以確認原因。','The numbers suggest a possible reason, but one shot cannot prove it.':'數據提供了線索，但只看一球還不能下定論。','The available numbers cannot show exactly why it happened.':'現有數字無法準確說明它為什麼發生。',
'Goal: No height goal (compared with the usual range)':'目標：沒設定高度目標（拿一般範圍當參考）',
'Not enough landing data to judge direction':'落點的數據不夠，看不出方向',
'Direction, shape and distance':'方向、球路和距離','Face, path, attack angle and loft':'桿面、路徑、入射角和仰角','Against your club speed':'對照你的桿頭速度','Repeating misses and shot-to-shot changes':'重複出現的失誤，和每球之間的起伏','Against your handicap level':'對照你的差點程度',
'Evaluating your ball flight':'看你的球路和落點','Evaluating your club data':'看你的桿頭數據','Checking flight height':'檢查彈道高度','Looking for patterns':'找出重複出現的毛病','Testing your impact factors':'檢查各項擊球因素',
'Looking for a pattern or a consistency problem':'看是固定問題還是穩定度問題','Some of these are shaky, so here is the swing geometry behind them. These are clues, not proof.':'有些項目不穩，所以我們再看背後的揮桿幾何數據。這些只是線索，不是定論。','What we read in your screenshots':'我們從截圖讀到的資料','Ball flight data':'球的數據','Club data':'桿頭數據','Swing geometry':'揮桿幾何數據','Not in these screenshots':'這次截圖裡沒有','There is no ball flight data in these screenshots, so we cannot tell whether your shots matched what you wanted. This report only shows how steady your club numbers are.':'這次截圖裡沒有球的數據，所以無法判斷你的球有沒有打出你要的結果。這份報告只能看你的桿頭數據穩不穩。','There is no club data in these screenshots, so we can show what the ball did but cannot trace it back to a cause.':'這次截圖裡沒有桿頭數據，所以只能看球的結果，沒辦法往回追原因。','Left-right distance was not found, so we can judge how steady your distance is but not your direction.':'沒有找到左右偏差，所以只能判斷距離穩不穩，沒辦法判斷方向。','Some screenshots showed averages only, not individual shots, so they were not used. Steadiness needs the screen that lists each shot.':'有幾張截圖只有平均值，沒有逐球數據，所以沒有使用。要判斷穩不穩，需要列出每一球的畫面。','Swing geometry readings were not available in this file.':'此檔案沒有揮桿幾何讀值。','Everything needed for the full analysis was found.':'完整分析需要的資料都找到了。','Left-right distance was not found, so only your distance is judged.':'沒有找到左右偏差，所以這裡只判斷距離。',': a pattern problem.':'：是固定問題。',': a consistency problem.':'：是穩定度問題。',': a consistency problem, so we checked how steady your important club data metrics are.':'：是穩定度問題，所以我們看了重要的桿頭數據穩不穩。','There are no club numbers in these screenshots, so we cannot trace these back to a cause.':'這次截圖裡沒有桿頭數據，所以沒辦法往回追原因。','Your results are steady. There are no club numbers in these screenshots, so the causes were not checked.':'你的結果很穩定。這次截圖裡沒有桿頭數據，所以沒有檢查原因。','Your results match what you wanted and are steady. There are no club numbers in these screenshots, so the causes were not checked.':'你的結果符合你要的，也很穩定。這次截圖裡沒有桿頭數據，所以沒有檢查原因。','These screenshots only show averages, not individual shots, so we cannot judge how steady you are. Please upload the screen that lists each shot.':'這些截圖只有平均值，沒有逐球數據，所以無法判斷你穩不穩。請上傳列出每一球的畫面。','Long iron (3-4)':'長鐵桿（3–4 號）','Mid iron (5-7)':'中鐵桿（5–7 號）','Short iron (8-PW)':'短鐵桿（8 號–PW）','Swing geometry: possible causes':'揮桿幾何數據：可能相關的因素','These swing geometry numbers may be behind the shaky results above. They are clues, not proof.':'以下是揮桿幾何數據，可能是上面結果不穩的原因。這些只是線索，不是定論。','Searching swing geometry for clues':'從揮桿幾何數據找線索','Choosing your top priorities':'挑出最優先的重點','Matching what we found to your goal':'拿結果對照你的目標',
'No height data in these numbers':'這些數字裡沒有高度的數據','Results match your goal and are steady':'結果符合你的目標，而且很穩','All steady for your level':'以你的程度來說，都很穩','Not enough impact data shown':'擊球相關的數據不夠','Nothing stands out in the swing geometry':'揮桿幾何數據裡沒有特別突出的地方','Not needed, nothing is shaky':'不需要，沒有哪項不穩',
'None detected':'沒有發現','Preparing your photos…':'正在處理照片…','Trying once more…':'再試一次…','Double-checking a height reading…':'再確認一次高度的數字…',
'AI analysis only runs when this page is opened inside Claude while signed in. A normal browser cannot run it yet.':'要先登入 Claude，並從 Claude 裡面開啟這個頁面，才能使用 AI 分析。一般的瀏覽器目前還不行。',
'AI analysis isn’t available in this view. Open the page from the Claude app while signed in.':'這個畫面沒辦法使用 AI 分析，請登入後從 Claude App 開啟這個頁面。',
'Image analysis isn’t enabled for this view.':'這個畫面沒有開啟圖片分析功能。',
'No shot data could be read from these screenshots.':'這些截圖裡讀不到任何擊球數據。',
' · choose a club to continue':'  ·  請先選球桿',
'Shorter bar = more repeatable. Black line = goal for your level.':'長條越短 = 越穩，黑線是你這個程度的目標。',
'How steady each one is, compared with players at your level.':'跟同程度的球友比，每一項有多穩。',
'How steady each of your important club data metrics is, compared with players at your level. Fuller bar = steadier.':'跟同程度的球友比，每項重要桿頭數據有多穩，長條越滿 = 越穩。',
'View from behind you. Curves are sketched from each shot’s start direction, landing spot and height. Green lane = on-target zone.':'從你背後往前看的畫面。球路是依每一球的起飛方向、落點和高度畫的示意圖，綠色區域 = 命中目標的範圍。',
'Too few shots carried the same distance, so the distance is not steady.':'飛行距離落在範圍內的球太少，所以距離不夠穩。',
'Goal: at least 7 of every 10 shots within ±5% of your average carry':'目標：每 10 球至少 7 球，飛行距離在平均的 ±5% 以內',
'Misses to the right':'向右偏','Misses to the left':'向左偏','Nicely on target':'穩穩命中目標','Results are a bit all over the place':'結果有點散','Mostly on target':'大多命中目標',
'You’re all set':'都設定好了','We turn it into insight.':'我們讓數據說人話','Too much data?':'數據太多、看不懂？'
});

/* ---- helpers ---- */
function U(s){return String(s==null?'':s)}
function fixu(u){return u==null?'':u.replace(/^ in$/,' 吋').replace(/^ yd$/,' 碼').replace(/^ ft$/,' 呎')}
function SH(x){return SHAPE[x]||x}
function SD(s){return s==='left'?'左邊':s==='right'?'右邊':s}
var LKZ={'face angle and club path':'桿面角度和桿頭路徑','face to path and strike spot':'桿面與路徑夾角和擊球點位置','dynamic loft, attack angle and strike height':'動態仰角、入射角和擊球點高低','the start direction and the curve behind the miss':'造成失誤的起飛方向和球路弧度'};
function names(s){return String(s).split(/,\s*/).map(function(x){var k=x.trim();return TN[k.toLowerCase()]||EX[k.charAt(0).toUpperCase()+k.slice(1)]||k}).join('、')}
function flightResultsZ(s){var z={'a lower peak':'最高點較低','a lower launch angle':'發射角較低','less spin':'轉速較少','a flatter landing angle':'落地角較平','shorter carry':'飛行距離較短','a higher peak':'最高點較高','a higher launch angle':'發射角較高','more spin':'轉速較多','a steeper landing angle':'落地角較陡'};var parts=String(s).split(/, and | and |, /).map(function(x){return z[x]||x});return parts.length<2?parts[0]:parts.slice(0,-1).join('、')+'，而且'+parts[parts.length-1]}
function vtype(v){return v==='pattern problem'?'固定問題':v==='consistency problem'?'穩定度問題':v==='pattern and consistency problem'?'固定與穩定度問題':v}
function HM(h){return {low:'偏低',medium:'中等',mid:'中等',high:'偏高'}[h]||h}
function GZ(h){return {low:'低彈道',medium:'中彈道',mid:'中彈道',high:'高彈道'}[h]||h}
function DESCZ(d){var m;
 if(d==='starts and finishes on line')return '一路都在目標線上';
 if(m=d.match(/^starts (left|right) of target and curves back toward it$/))return '起飛在目標'+SD(m[1])+'，再拐回目標方向';
 if(m=d.match(/^curves to the (left|right) and ends up (left|right) of target$/))return '球往'+side(m[1])+'拐彎，最後落在目標'+SD(m[2]);
 if(m=d.match(/^starts (left|right) and flies straight, ending (left|right) of target$/))return '起飛偏'+side(m[1])+'、直直飛，最後落在目標'+SD(m[2]);
 if(m=d.match(/^starts (left|right) and curves back, but still ends (left|right) of target$/))return '起飛偏'+side(m[1])+'、有拐回來，但還是落在目標'+SD(m[2]);
 if(m=d.match(/^finishes well (left|right) of target$/))return '落點偏目標'+SD(m[1])+'很多';
 if(d==='finishes on target without a clear curve')return '沒有明顯的弧度';
 if(d==='shape not clear from the numbers')return '光看數字分不出球路';
 return null}
function GOAL(g){var m;
 if(g==='Start on the target line')return '起飛在目標線上';
 if(m=g.match(/^Start on the target line or a little (left|right) of it$/))return '起飛在目標線上，或稍微偏'+side(m[1])+'一點';
 if(g==='No goal given')return '沒設定目標';
 if(g==='A straight shot')return '打直球';
 if(g==='A fade')return '打 Fade';
 if(g==='A draw')return '打 Draw';
 if(g==='A curve that still finishes on target')return '可以有弧度，但最後要落在目標上';
 if(g==='No shape goal given')return '沒設定球路目標';
 if(g==='Finish within 5% of the distance from the target line')return '落點離目標線不超過飛行距離的 5%';
 if(g==='No target given')return '沒設定目標';
 if(g==='No height goal (compared with the usual range)')return '沒設定高度目標（拿一般範圍當參考）';
 if(m=g.match(/^A (low|medium|mid|high) flight; height range within ([\d.]+) yards$/))return '打'+GZ(m[1])+'；最高點範圍在 '+m[2]+' 碼以內';
 if(m=g.match(/^Height range within ([\d.]+) yards$/))return '最高點範圍在 '+m[1]+' 碼以內';
 if(m=g.match(/^A (low|medium|mid|high) flight$/))return '打'+GZ(m[1]);
 if(m=g.match(/^within ±([\d.]+)(°| mm| mph| in| yd)?$/))return '±'+m[1]+fixu(m[2]||'')+' 以內';
 if(g==='at least 7 of every 10 shots within ±5% of your average carry')return '每 10 球至少 7 球，飛行距離在平均的 ±5% 以內';
 return null}
function GAP1(s){var m;
 if(m=s.match(/^(?:(.*): )?only (\d+) shots?$/))return (m[1]?club(m[1])+'：':'')+'只有 '+m[2]+' 球';
 if(m=s.match(/^(?:(.*): )?could not check (.*)$/))return (m[1]?club(m[1])+'：':'')+'沒辦法檢查'+names(m[2]);
 if(s==='some screenshots showed averages only and were not used')return '有幾張截圖只有平均值，沒有使用';
 if(s==='no usable shot data')return '沒有可用的擊球數據';
 return s}
function GAPS(s){return s.split('; ').map(GAP1).join('；')}

/* ---- rules ---- */
Object.assign(EX,{
 'Other measurements':'其他量測數據',
 'CSV import details':'CSV 匯入明細',
 'Height is steady on the remaining shots':'其餘球的彈道高度穩定',
 'Mean ± Tolerance':'平均值 ± 容許值',
 'Face to path is not steady':'桿面與路徑夾角不穩定',
 'No repeated ball-flight problem was identified':'未發現反覆出現的球路問題',
 'Too high for this club':'高於這支球桿的一般範圍',
 'Too low for this club':'低於這支球桿的一般範圍',
'Improve horizontal strike spot consistency':'讓擊球點的左右位置更穩定','Improve vertical strike spot consistency':'讓擊球點的上下位置更穩定','Improve strike-spot consistency':'讓擊球點更穩定','Center your strike':'把平均擊球點移近桿面中心','Move into driver strike zone':'把平均擊球點移進一號木目標區','Move low point farther after the ball':'把平均最低點移到更靠球後的位置','Move low point closer to the ball':'把平均最低點移近球的位置','Improve low-point position':'改善最低點的平均位置','Improve low-point consistency':'改善最低點穩定度','Improve low-point position and consistency':'改善最低點位置與穩定度','Flight height consistency needs work':'彈道高度穩定度需要改善','Average strike is outside the driver target zone.':'平均擊球點在一號木目標區之外。','Increase average dynamic loft':'提高平均動態仰角','Reduce average dynamic loft':'降低平均動態仰角','Increase average dynamic loft and improve consistency':'提高平均動態仰角並改善穩定度','Reduce average dynamic loft and improve consistency':'降低平均動態仰角並改善穩定度','Your average dynamic loft is not supporting the flight height you selected.':'你的平均動態仰角不足以支持你選的彈道高度。','Your average dynamic loft is not supporting the flight height you selected. It also changes too much from shot to shot.':'你的平均動態仰角不足以支持你選的彈道高度，而且每一球的變化也太大。','This is a goal-based comparison, not a universal dynamic-loft target.':'這是依照你選的球路作比較，不是通用的動態仰角標準。','The average is compared with your selected flight, not a universal dynamic-loft target.':'平均值是依照你選的球路作比較，不是通用的動態仰角標準。','The average is compared with your selected flight, not a universal dynamic-loft target. Repeatability also needs work.':'平均值是依照你選的球路作比較，不是通用的動態仰角標準；穩定度也需要改善。','Reduce dynamic loft variation':'減少動態仰角變化','Reduce spin loft variation':'減少倒旋角變化','Reduce attack angle variation':'減少入射角變化','Reduce face-to-path variation':'減少桿面與路徑夾角變化','Reduce face angle variation':'減少桿面角度變化','Reduce club path variation':'減少桿頭路徑變化',
'Next-level improvement':'下一階段提升','NEXT-LEVEL':'下一階段','One measured priority from this sample.':'這組數據有一項明確的改進重點。','Two measured priorities, in order.':'這組數據有兩項改進重點，已按順序排列。','Ball-flight goals met; these are optional next-level improvements.':'球路結果已達標；以下是下一階段可以提升的項目。',
'Observation:':'實測數據：','What it means:':'這代表：','Possible link:':'可能關聯：','Expected outcome:':'預期結果：','Expected result:':'預期結果：','The measured variation exceeds the configured consistency limit.':'實測變化超過目前設定的穩定度上限。','No ball-flight cause is claimed from this sample.':'這組數據不足以判定它造成了球路問題。','The average strike is outside the target area for this club and player level.':'平均擊球點超出這支球桿和目前程度的目標區域。','The average strike is outside the target area for a driver.':'平均擊球點超出一號木的目標區域。','Your low point averages before the ball. For an iron, it should be after the ball.':'你的平均最低點在球前。鐵桿的最低點應在球後。','Your low point is after the ball, but not far enough after for this iron.':'你的平均最低點已在球後，但對這支鐵桿來說還不夠遠。','Your low point is farther after the ball than the usual range for this iron.':'你的平均最低點比這支鐵桿的一般範圍更靠球後。','Your average low point is outside the usual range for this club.':'你的平均最低點超出這支球桿的一般範圍。','Your average low point is in range, but it moves too much from shot to shot.':'平均最低點在範圍內，但每一球的位置變化太大。','Both the average position and repeatability need work.':'平均位置和穩定度都需要改善。','The average position needs work.':'平均位置需要改善。','The average position is good; repeatability needs work.':'平均位置達標，但穩定度需要改善。','More repeatable contact.':'讓擊球接觸更容易重複。','Not in this CSV':'這份 CSV 沒有','Low point is before the ball':'最低點在球前','Low point is not far enough after the ball':'最低點已在球後，但還不夠遠','Low point is too far after the ball':'最低點太靠球後','Low point is below the club range':'最低點低於這支球桿的範圍','Low point is above the club range':'最低點高於這支球桿的範圍','Average position is in the club range':'平均位置符合這支球桿的參考範圍','Position needs work':'平均位置需要改善','There is no ball-flight data in this CSV, so we cannot tell whether your shots matched what you wanted. This report only shows how steady your club numbers are.':'這份 CSV 沒有球路數據，因此無法判斷球是否符合你的目標。報告只能檢查桿頭數據的穩定度。','There is no club data in this CSV, so we can show what the ball did but cannot trace it back to a cause.':'這份 CSV 沒有桿頭數據，因此只能看球的結果，無法往回找可能原因。','There are no club numbers in this CSV, so we cannot trace these back to a cause.':'這份 CSV 沒有桿頭數據，因此無法往回找可能原因。'
});
Object.assign(EX,{
 'Upload a CSV of your shot data to get a precise, numbers-first report.':'上傳擊球數據的 CSV 檔，就能看出這次打得怎樣、下次該練什麼。',
 'Tap or drag your shot CSV here':'點選或拖曳 CSV 檔到這裡',
 'One row per shot. Numbers are analyzed exactly as provided.':'CSV 檔每列填一球，分析會以檔案中的數據為準。',
 'No CSV selected':'尚未選擇 CSV 檔',
 'No shot data was found in the CSV.':'這份 CSV 檔沒有擊球數據。',
 'Reading CSV…':'正在讀取 CSV 檔…',
 'Please choose a CSV file.':'請選擇 CSV 檔。',
 'Could not read this CSV.':'無法讀取這份 CSV 檔。',
 'The CSV needs a header row and at least one shot.':'CSV 檔需要有欄位名稱，並至少包含一球的數據。',
 'No usable shot rows were found. Use numeric columns such as carry, club_speed and ball_speed.':'找不到可用的擊球數據。請確認飛行距離、桿頭速度、球速等欄位填的是數字。',
 'Remove':'移除',
 'Side view of ball flight':'球路側面圖',
 'Position references guide the next check; only a measured low-point position is marked as a direct problem.':'參考範圍可用來決定下一步要看什麼。這裡只有實測最低點位置超出範圍時，會直接標示為問題。',
 'Reference only — size is not inherently better':'僅供參考，半徑大小本身沒有好壞',
 'Reference only — not a universal target':'僅供參考，合適的數值因人而異',
 'Neutral-path reference':'中性桿頭路徑的參考值',
 'No clear strength could be confirmed from the data available.':'目前的數據還看不出特別穩定的表現。',
 'The ± number is your biggest miss from your own average, so smaller is steadier. Average shows where you are on average: steady is only good if the average is in the right place.':'± 表示單球和平均值的最大差距，越小代表越穩定。平均值則要看是否符合你想打的球路。'
});
Object.assign(TN,{'flight height':'彈道高度','carry distance':'飛行距離','landing direction':'落點方向','start direction':'起飛方向','strike efficiency':'擊球效率'});
TN['strike-location']='擊球點';
EX['One costly short-carry miss']='有一球明顯打短';

function lowPointPosition(value){
 return value.split(' to ').map(function(position){
  return position.replace(/^([\d.]+(?:–[\d.]+)?) in (before|after)(?: the ball)?$/,function(_,distance,direction){
   return (direction==='before'?'到球前':'通過球後')+' '+distance+' 吋';
  });
 }).join('至');
}

var RULES=[
[/^Horizontal strike spot and vertical strike spot consistency is ±([\d.]+) mm and ±([\d.]+) mm, above the ±([\d.]+) mm limit\.$/,function(m){return '擊球點左右變動 ±'+m[1]+' mm，上下變動 ±'+m[2]+' mm，兩項都超過 ±'+m[3]+' mm 的上限。'}],
[/^(Horizontal|Vertical) strike spot consistency is ±([\d.]+) mm, above the ±([\d.]+) mm limit\.$/,function(m){return '擊球點'+(m[1]==='Horizontal'?'左右':'上下')+'變動 ±'+m[2]+' mm，超過 ±'+m[3]+' mm 的上限。'}],
[/^(\d+) shots (loaded|ready)$/,function(m){return '已載入 '+m[1]+' 球'}],
[/^Goal: (low|medium|high) flight(?:; height range within ([\d.]+) yards)?\.$/,function(m){return '目標：'+GZ(m[1])+(m[2]?'，各球最高點相差不超過 '+m[2]+' 碼':'')+'。'}],
[/^Range \(Max − Min\): ([\d.]+) ft(\.)?$/,function(m){return '範圍（最大值 − 最小值）：'+m[1]+' 呎'+(m[2]?'。':'')}],
[/^Medium flight ([\d.]+)–([\d.]+) ft$/,function(m){return '中彈道 '+m[1]+'–'+m[2]+' 呎'}],
[/^([\d.]+) ft$/,function(m){return m[1]+' 呎'}],
[/^Peak ([\d.]+) ft · Carry ([\d.]+) yd(?: · Usual range ([\d.]+)–([\d.]+) ft)?$/,function(m){return '最高點 '+m[1]+' 呎 · 飛行距離 '+m[2]+' 碼'+(m[3]?' · 一般高度 '+m[3]+'–'+m[4]+' 呎':'')}],
[/^Average depends on the intended (draw|fade|straight)$/,function(m){return '合適的平均值會隨球路而變，這次的目標是'+({draw:' Draw',fade:' Fade',straight:'直球'}[m[1]])+'。'}],
[/^([+-]?[\d.]+)° for a neutral path( — not used as a target for this shot)?$/,function(m){return '中性桿頭路徑參考值 '+m[1]+'°'+(m[2]?'，這次以你選的球路為準':'')}],
[/^Target: ([\d.]+(?:–[\d.]+)? in (?:after|before)(?: to [\d.]+ in after)? the ball)$/,function(m){return '目標：'+lowPointPosition(m[1])}],
[/^Reference: ([\d.]+)–([\d.]+)( in|°)$/,function(m){return '參考範圍：'+m[1]+'–'+m[2]+fixu(m[3])}],
[/^Your (.+?) flight ((?:matches your|does not consistently match your) .+?)\.$/,function(m){return club(m[1])+'的彈道'+tz(m[2].charAt(0).toUpperCase()+m[2].slice(1))+'。'}],
[/^Compared with your usual shots, this one had (.*)\.$/,function(m){return '跟你平常的球相比，這一球的'+flightResultsZ(m[1])+'。'}],
[/^(.+\.) (One .+ also stood out\.)$/,function(m){return tz(m[1])+' '+tz(m[2])}],
[/^(.*) · (\d+) shots · (.*)$/,function(m){var z=m[3];if(EX[z])z=EX[z];else{var q=z.match(/^Goal: (.*)$/);if(q)z='目標：'+q[1].replace(' + ','＋').replace(/Low flight/g,'低彈道').replace(/Mid flight/g,'中等彈道').replace(/High flight/g,'高彈道')}return club(m[1])+' · '+m[2]+' 球 · '+z}],
[/^Turn your (straight|fade|draw|slice|hook|push|pull) into a (fade|draw)$/i,function(m){return '把 '+SH(m[1].replace(/^./,function(c){return c.toUpperCase()}))+' 調整成 '+SH(m[2].replace(/^./,function(c){return c.toUpperCase()}))}],
[/^Reduce your (fade|draw|slice|hook)$/i,function(m){return '減少 '+SH(m[1].replace(/^./,function(c){return c.toUpperCase()}))+' 的彎曲幅度'}],
[/^Reduce your (left|right) misses$/i,function(m){return '減少'+side(m[1])+'側失誤'}],
[/^Stabilize your (fade|draw)$/i,function(m){return '穩定你的 '+SH(m[1].replace(/^./,function(c){return c.toUpperCase()}))}],
[/^Match your (low|medium|high)-flight goal more often$/i,function(m){return '更穩定地打出'+GZ(m[1])}],
[/^Your (.*) shots mostly finish (left|right)\.$/,function(m){return '你的 '+club(m[1])+' 大多落在目標'+side(m[2])+'。'}],
[/^Your (.*) shots miss on both sides of the target\.$/,function(m){return '你的 '+club(m[1])+' 在目標左右兩邊都有失誤。'}],
[/^Your (.*) carry distance is not steady\.$/,function(m){return '你的 '+club(m[1])+' 飛行距離不穩定。'}],
[/^Your (.*) flight is (.*)\.$/,function(m){return '你的 '+club(m[1])+' 彈道'+tz(m[2])+'。'}],
[/^Your (.*) height is not steady\.$/,function(){return '這組球的彈道高度不太穩。'}],
[/^The curve on your (.*) shots changes too much shot to shot\.$/,function(m){return '用'+club(m[1])+'打出的球，彎曲方向或幅度每球差異太大。'}],
[/^Your (.*) shots mostly (fade|draw|slice|hook|push draw|pull fade)(, not (fade|draw|straight))?(, and curve is not steady)?\.$/i,function(m){return '你的 '+club(m[1])+' 多數是 '+SH(m[2].replace(/^./,function(c){return c.toUpperCase()}))+(m[3]?'，不是 '+SH(m[4].replace(/^./,function(c){return c.toUpperCase()})):'')+(m[5]?'，而且球路弧度不穩定':'')+'。'}],
[/^Mostly starts (left|right)( and is not steady)?$/,function(m){return '大多偏'+side(m[1])+'起飛'+(m[2]?'，而且起飛方向不穩定':'')}],
[/^Mostly finishes (left|right)$/,function(m){return '大多落在目標'+side(m[1])}],
[/^Repeated (left|right) misses$/,function(m){return '多球偏離目標'+side(m[1])}],
[/^Mostly (fade|draw|slice|hook|straight|push|pull|push draw|pull fade)(, not (fade|draw|straight))?(, and curve is not steady|, but curve is not steady)?$/i,function(m){return '多數是 '+SH(m[1].replace(/^./,function(c){return c.toUpperCase()}))+(m[2]?'，不是 '+SH(m[3].replace(/^./,function(c){return c.toUpperCase()})):'')+(m[4]?'，而且球路弧度不穩定':'')}],
[/^(Only )?(\d+) of (\d+) shots matched your (straight|draw|fade) goal(\.)?$/i,function(m){return m[3]+' 球裡'+(m[1]?'只有':'有')+' '+m[2]+' 球符合你指定的 '+SH(m[4][0].toUpperCase()+m[4].slice(1))+' 球路'+(m[5]?'。':'')}],
[/^Shape unavailable from the launch and spin readings$/,function(){return '起飛方向與旋轉軸資料不足，無法判斷球路'}],
[/^(\d+) of (\d+) shots had (draw spin|fade spin|straight spin)\. Averages: club path ([+\-\d.]+)°, face to path ([+\-\d.]+)°, start direction ([+\-\d.]+)°\.(?: Face to path varies up to ±([\d.]+)°\.)?$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球是 '+(SPIN[m[3]]||m[3])+'。平均桿頭路徑 '+m[4]+'°、桿面與路徑夾角 '+m[5]+'°、起飛方向 '+m[6]+'°。'+(m[7]?'桿面與路徑夾角最多變化 ±'+m[7]+'°。':'')}],
[/^Repeatable (fade|draw|slice|hook|straight|push|pull)$/i,function(m){return '可重複的 '+SH(m[1].replace(/^./,function(c){return c.toUpperCase()}))}],
[/^Mixed curve pattern$/,function(){return '球路彎曲方向不固定'}],
[/^(\d+) of (\d+) shots carried within ±([\d.]+) yd of the average\.$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球的飛行距離在平均值 ±'+m[3]+' 碼內。'}],
[/^Impact location data was available on (\d+) of (\d+) shots, so strike findings are an early clue\.$/,function(m){return m[2]+' 球裡只有 '+m[1]+' 球有擊球點數據，所以擊球點結論只是初步線索。'}],
[/^Your (.*) shots show no repeatable performance problem\. (.*)\.$/,function(m){return '你的 '+club(m[1])+' 沒有重複出現的表現問題。'+tz(m[2])+'。'}],
[/^(.*) also stood out\.$/,function(m){return tz(m[1])+'，也特別值得留意。'}],
[/^Shot (\d+) · ([\d.]+) yd carry(?: · (\d+) yd below your session median)?$/,function(m){return '第 '+m[1]+' 球 · 飛行 '+m[2]+' 碼'+(m[3]?' · 比這組中位數少 '+m[3]+' 碼':'')}],
[/^Shot (\d+) · finished ([\d.]+)% (right|left) of target$/,function(m){return '第 '+m[1]+' 球 · 最後偏目標'+side(m[3])+' '+m[2]+'%'}],
[/^Shot (\d+) · unusual start direction$/,function(m){return '第 '+m[1]+' 球 · 起飛方向異常'}],
[/^Shot (\d+) · unusual ball-speed loss$/,function(m){return '第 '+m[1]+' 球 · 球速異常下降'}],
[/^(\d+) of (\d+) shots had unusually (low|high) flight$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球彈道異常偏'+(m[3]==='low'?'低':'高')}],
[/^(\d+) of (\d+) shots lost meaningful carry$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球飛行距離明顯損失'}],
[/^(\d+) of (\d+) shots curved (right|left) and missed (right|left)$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球往'+side(m[3])+'彎，而且落在目標'+side(m[4])+'側'}],
[/^(\d+) of (\d+) shots finished (right|left) of target$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球最後落在目標'+side(m[3])+'側'}],
[/^(\d+) of (\d+) shots started (right|left)$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球偏'+side(m[3])+'起飛'}],
[/^(\d+) of (\d+) shots lost ball speed$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球球速明顯下降'}],
[/^Peaks (\d+)–(\d+) ft(?: \(average (\d+) ft\))?\. Outside the noted shot, height range: (\d+) ft \(([\d.]+) yards\)\.$/,function(m){return '全部球的最高點介於 '+m[1]+'–'+m[2]+' 呎'+(m[3]?'，平均 '+m[3]+' 呎':'')+'。其餘球的最高點相差 '+m[4]+' 呎（'+m[5]+' 碼）。'}],
[/^Dynamic loft was unusually (low|high)(; spin loft was unusually low)?\.$/,function(m){return '動態仰角異常偏'+(m[1]==='low'?'低':'高')+(m[2]?'；倒旋角也異常偏低':'')+'。'}],
[/^Spin loft was unusually low\.$/,function(){return '倒旋角異常偏低。'}],
[/^Face to path was (open|closed) to the path\.$/,function(m){return '桿面相對路徑明顯偏'+(m[1]==='open'?'開':'關')+'。'}],
[/^Face angle pointed (right|left)\.$/,function(m){return '桿面角度指向'+side(m[1])+'側。'}],
[/^Start direction and curve can both affect the finish\.$/,function(){return '起飛方向和彎曲都可能影響最後落點。'}],
[/^The measured strike was away from face centre\.$/,function(){return '實測擊球點偏離桿面中心。'}],
[/^Your (.*) sample includes a clear contact-related distance loss\.$/,function(){return '有一球沒打紮實，飛行距離也明顯偏短。'}],
[/^Shot (\d+) had the (lowest|highest) flight at ([\d.]+) ft\. On the same shot, dynamic loft was ([\d.]+)°, launch was ([\d.]+)°, spin was (\d+) rpm and landing angle was ([\d.]+)°\.$/,function(m){return '第 '+m[1]+' 球的彈道'+(m[2]==='lowest'?'最低':'最高')+'，最高點 '+m[3]+' 呎。同一球的動態仰角是 '+m[4]+'°、發射角 '+m[5]+'°、轉速 '+m[6]+' rpm、落地角 '+m[7]+'°。'}],
[/^Shot (\d+) was ([\d.]+) mm (toe|heel) and ([\d.]+) mm (high|low)\. With club speed near your normal range, it also produced ball speed ([\d.]+) mph, smash ([\d.]+) and carry ([\d.]+) yd\.$/,function(m){return '第 '+m[1]+' 球偏'+(m[3]==='toe'?'趾端':'跟端')+' '+m[2]+' mm、偏'+(m[5]==='high'?'高':'低')+' '+m[4]+' mm。在桿頭速度接近平常範圍時，這球的球速只有 '+m[6]+' mph、擊球效率 '+m[7]+'、飛行距離 '+m[8]+' 碼。'}],
[/^Shot (\d+) had spin axis ([-\d.]+)°; on the same shot, face to path was ([-\d.]+)°\.$/,function(m){return '第 '+m[1]+' 球的旋轉軸是 '+m[2]+'°；同一球的桿面與路徑夾角是 '+m[3]+'°。'}],
[/^Based on (\d+) shots, so treat this as an early clue\.$/,function(m){return '根據 '+m[1]+' 球分析，因此先把結果視為初步線索。'}],
[/^Based on (\d+) shots\.$/,function(m){return '根據 '+m[1]+' 球分析。'}],
[/^Face to path averages ([+\-\d.]+)°(?: and varies up to ±([\d.]+)° against a ±([\d.]+)° limit)?\.$/,function(m){return '桿面與路徑夾角平均 '+m[1]+'°'+(m[2]?'，最多變化 ±'+m[2]+'°，上限是 ±'+m[3]+'°':'')+'。'}],
[/^Face angle averages ([+\-\d.]+)°(?: and varies up to ±([\d.]+)° against a ±([\d.]+)° limit)?\.$/,function(m){return '桿面角度平均 '+m[1]+'°'+(m[2]?'，最多變化 ±'+m[2]+'°，上限是 ±'+m[3]+'°':'')+'。'}],
[/^This is the clearest measured reason the ball curves (left|right)( and often finishes (left|right))?\.$/,function(m){return '這是實測數據裡最能解釋球為什麼往'+side(m[1])+'彎'+(m[2]?'、而且經常落在'+side(m[3]):'')+'的因素。'}],
[/^This is the clearest measured reason the ball often starts (left|right)\.$/,function(m){return '這是實測數據裡最能解釋球為什麼經常偏'+side(m[1])+'起飛的因素。'}],
[/^Your (.*) results show (\d) measured priorit(?:y|ies): (.*)\.$/,function(m){var z={'center your strike':'把平均擊球點移近桿面中心','move into driver strike zone':'把平均擊球點移進一號木目標區','move low point farther after the ball':'把平均最低點移到更靠球後的位置','move low point closer to the ball':'把平均最低點移近球的位置','improve low-point position':'改善最低點的平均位置','improve low-point consistency':'改善最低點穩定度','improve low-point position and consistency':'改善最低點位置與穩定度','reduce dynamic loft variation':'減少動態仰角變化','reduce spin loft variation':'減少倒旋角變化','reduce attack angle variation':'減少入射角變化','reduce club speed variation':'減少桿頭速度變化','reduce face-to-path variation':'減少桿面與路徑夾角變化','reduce face angle variation':'減少桿面角度變化','reduce club path variation':'減少桿頭路徑變化'};return '你的 '+club(m[1])+' 有 '+m[2]+' 項明確的改進重點：'+m[3].split(', ').map(function(x){return z[x]||x}).join('、')+'。'}],
[/^Average low point is ([\d.]+) in (before|after) the ball; target is (.*)\. Consistency is ±([\d.]+) in against a ±([\d.]+) in limit\.$/,function(m){return '平均最低點在'+(m[2]==='before'?'到球前':'通過球後')+' '+m[1]+' 吋；目標是 '+lowPointPosition(m[3])+'。穩定度 ±'+m[4]+' 吋，上限 ±'+m[5]+' 吋。'}],
[/^Move the average into (.*) and reduce variation to ±([\d.]+) in or less\.$/,function(m){return '把平均最低點調整到'+lowPointPosition(m[1])+'，並把穩定度降到 ±'+m[2]+' 吋以內。'}],
[/^Move the average into (.*)\.$/,function(m){return '把平均最低點調整到'+lowPointPosition(m[1])+'。'}],
[/^Reduce low-point variation to ±([\d.]+) in or less\.$/,function(m){return '把最低點穩定度降到 ±'+m[1]+' 吋以內。'}],
[/^More repeatable contact should make (.*) easier to repeat\.$/,function(m){return '擊球接觸更穩定後，'+names(m[1])+'應該更容易重複。'}],
[/^Your (.*) results meet the selected goal, with no clear priority from this sample\.$/,function(m){return '你的 '+club(m[1])+' 符合所選目標，這組數據沒有明確的改進重點。'}],
[/^Your ball-flight results meet the selected goal; these are next-level improvements\.$/,function(){return '你的球路結果符合所選目標；以下是下一階段可以提升的項目。'}],
[/^(\d+) of (\d+) shots finished inside the target zone\.$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球落在目標範圍內。'}],
[/^(\d+) of (\d+) carries stayed within ±5% of average\.$/,function(m){return (m[1]===m[2]?m[2]+' 球的飛行距離全都在':m[2]+' 球中，有 '+m[1]+' 球的飛行距離在')+'平均值的 ±5% 以內。'}],
[/^Club speed consistency is within the ([\d.]+) mph limit\.$/,function(m){return '桿頭速度很穩定，變化在 ±'+m[1]+' mph 以內。'}],
[/^Your strike averages ([\d.]+) mm toward the (toe|heel) and ([\d.]+) mm (high|low)\. Off-centre contact can change launch, ball speed, spin and distance\.$/,function(m){return '你的擊球點平均偏'+(m[2]==='toe'?'趾端':'跟端')+' '+m[1]+' mm、偏'+(m[4]==='high'?'高':'低')+' '+m[3]+' mm。偏離中心會影響起飛、球速、轉速和距離。'}],
[/^Average strike is ([\d.]+) mm from face centre\.$/,function(m){return '平均擊球點離桿面中心 '+m[1]+' mm。'}],
[/^Average strike is ((?:[\d.]+ mm (?:toward the (?:toe|heel)|high|low))(?: and [\d.]+ mm (?:high|low))?), (?:([\d.]+) mm from face centre|(outside the driver target zone))\.$/,function(m){
 var position=m[1].split(' and ').map(function(part){
  var reading=part.match(/^([\d.]+) mm (.+)$/);
  var direction={'toward the toe':'偏趾端','toward the heel':'偏跟端',high:'偏高',low:'偏低'};
  return direction[reading[2]]+' '+reading[1]+' mm';
 }).join('、');
 return '平均擊球點'+position+(m[3]?'，超出一號木目標區。':'，離桿面中心 '+m[2]+' mm。');
}],
[/^Strike location can affect several ball-flight results at once\.$/,function(){return '擊球點位置會同時影響多項球路結果。'}],
[/^Bring average strike within ([\d.]+) mm of face centre\.$/,function(m){return '把平均擊球點移到離桿面中心 '+m[1]+' mm 以內。'}],
[/^(Dynamic loft|Spin loft|Attack angle|Club speed|Face to path|Face angle|Club path) affects (.*)\.$/,function(m){var z={'launch, spin, peak height and carry':'起飛、轉速、最高點和飛行距離','ball speed and carry':'球速和飛行距離','curve and landing direction':'球路弧度和落點方向','start direction':'起飛方向'};return tn(m[1])+'會影響'+(z[m[2]]||m[2])+'。'}],
[/^(Dynamic loft|Spin loft|Attack angle|Club speed|Face to path|Face angle|Club path) consistency is ±([\d.]+)(°| mph| mm), above the ±([\d.]+)(°| mph| mm) limit\.$/,function(m){return tn(m[1])+'的變化為 ±'+m[2]+fixu(m[3])+'，超過 ±'+m[4]+fixu(m[5])+' 的上限。'}],
[/^(Dynamic loft|Spin loft|Attack angle|Club speed|Face to path|Face angle|Club path) is a measured impact factor linked to the result\.$/,function(m){return tn(m[1])+'是與這個結果相關的實測擊球因素。'}],
[/^Reduce (dynamic loft|spin loft|attack angle|club speed|face to path|face angle|club path) consistency to ±([\d.]+)(°| mph| mm) or less\.$/,function(m){return '把'+tn(m[1])+'穩定度降到 ±'+m[2]+fixu(m[3])+' 以內。'}],
[/^(\d+) unusual (.*) reading(?:s were| was) flagged and kept in the analysis\.$/,function(m){return '有 '+m[1]+' 筆'+tn(m[2])+'數據被標記為離群值，但仍保留在分析中。'}],
[/^(.*) has only (\d+) paired shots, so its result link is a preliminary clue\.$/,function(m){return tn(m[1])+'只有 '+m[2]+' 球有成對數據，因此與結果的關係只是初步線索。'}],
[/^(\d+) \/ (\d+) screenshots(\s+·\s+choose a club to continue)?$/,function(m){return m[1]+' / '+m[2]+' 張截圖'+(m[3]?'  ·  請先選球桿':'')}],
[/^Maximum (\d+) screenshots\. (\d+) images? (?:was|were) left out\.$/,function(m){return '最多可上傳 '+m[1]+' 張截圖，已略過 '+m[2]+' 張。'}],
[/^Screenshots with individual shots: (\d+) of (\d+)\.$/,function(m){return m[2]+' 張截圖中，有 '+m[1]+' 張讀到逐球數據。'}],
[/^Screenshots with averages only: ([\d, ]+)\.$/,function(m){return '只有平均值的截圖：第 '+m[1].replace(/, /g,'、')+' 張。'}],
[/^Screenshots with no readable shot data: ([\d, ]+)\.$/,function(m){return '讀不到擊球數據的截圖：第 '+m[1].replace(/, /g,'、')+' 張。'}],
[/^Duplicate shot rows removed: (\d+)\.$/,function(m){return '已略過 '+m[1]+' 筆重複擊球。'}],
[/^Reading screenshots (\d+)–(\d+) of (\d+)…$/,function(m){return '正在讀第 '+m[1]+'–'+m[2]+' 張截圖（共 '+m[3]+' 張）…'}],
[/^Analyzing (\d+) shots…$/,function(m){return '正在分析這 '+m[1]+' 球…'}],
[/^Couldn’t open (.*)\. Please try a JPEG or PNG screenshot\.$/,function(m){return '打不開 '+m[1]+'，請改用 JPEG 或 PNG 格式的截圖。'}],
[/^Couldn’t analyze: (.*) Please try again\.$/,function(m){var e=tz(m[1]);return '分析沒有成功：'+(e===m[1]&&m[1]==='unknown error'?'不明原因':e)+' 請再試一次。'}],
[/^#(\d+) · (MEASURED|SUPPORTED|UNCONFIRMED)$/i,function(m){return '#'+m[1]+' · '+{measured:'已測量',supported:'有佐證',unconfirmed:'未證實'}[m[2].toLowerCase()]}],
[/^#(\d+) · (HIGH|MEDIUM|LOW) EVIDENCE$/i,function(m){return '#'+m[1]+' · '+{high:'高證據強度',medium:'中等證據強度',low:'低證據強度'}[m[2].toLowerCase()]}],
[/^Average ([\d.]+)( yd| mph|°| rpm| ft)? · Range ([\d.]+)–([\d.]+)( yd| mph|°| rpm| ft)?(?: · Biggest miss from average: ([\d.]+)( yd| mph|°| rpm| ft)?)?$/,function(m){return '平均 '+m[1]+fixu(m[2]||'')+' · 範圍 '+m[3]+'–'+m[4]+fixu(m[5]||'')+(m[6]?' · 離平均最遠 '+m[6]+fixu(m[7]||''):'')}],
[/^Reference used for this club: ([\d.]+)–([\d.]+)\.$/,function(m){return '這支球桿使用的參考範圍：'+m[1]+'–'+m[2]+'。'}],
[/^(\d+) of (\d+) shots are within ±5% of average carry\.$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球的飛行距離在平均值 ±5% 以內。'}],
[/^The measured (.*) problem appears alongside the (.*) problems?\.$/,function(m){return '實測的'+tn(m[1])+'問題，和'+names(m[2])+'問題同時出現。'}],
[/^(.*) variation may be contributing to (.*)\.$/,function(m){return tn(m[1])+'的變化可能與'+names(m[2])+'有關。'}],
[/^Off-centre contact may be contributing to (.*)\.$/,function(m){return '偏離中心的擊球可能與'+names(m[1])+'有關。'}],
[/^Low-point delivery may be contributing to (.+)\.$/,function(m){return '揮桿最低點可能影響'+names(m[1].replace(/ and /g, ', '))+'。'}],
[/^Reducing this variation should make (.*) easier to repeat\.$/,function(m){return '減少這項變化後，'+names(m[1])+'應該更容易重複。'}],
[/^A more centred strike should make (.*) easier to repeat\.$/,function(m){return '擊球點更接近中心後，'+names(m[1])+'應該更容易重複。'}],
[/^Dynamic loft averages ([-\d.]+)°\. Your measured flight is too (low|high) for your (low|medium|high)-flight goal\.(?: Consistency is ±([-\d.]+)° against a ±([-\d.]+)° limit\.)?$/,function(m){return '動態仰角平均 '+m[1]+'°。實測彈道相對你的'+GZ(m[3])+'目標太'+(m[2]==='low'?'低':'高')+'。'+(m[4]?'的變化為 ±'+m[4]+'°，上限是 ±'+m[5]+'°。':'')}],
[/^Dynamic loft may be contributing to the flight being too (low|high)\.$/,function(m){return '動態仰角可能讓彈道太'+(m[1]==='low'?'低':'高')+'。'}],
[/^(Raise|Lower) the average dynamic loft(?: while keeping it repeatable| and reduce variation to ±([-\d.]+)° or less)\.$/,function(m){return (m[1]==='Raise'?'提高':'降低')+'平均動態仰角'+(m[2]?'，並把變化控制在 ±'+m[2]+'° 以內':'，同時維持穩定')+'。'}],
[/^A better-matched average should help move launch and peak height toward your selected flight\.$/,function(){return '平均值更符合目標後，起飛角和最高點應更接近你選的球路。'}],
[/^(\d+) of (\d+) shots landed on target(?:\. Most common shot: (.*)\.)?$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球落在目標範圍內'+(m[3]?'。最常見的是 '+SH(m[3].replace(/^./,function(c){return c.toUpperCase()}))+'。':'')}],
[/^Shot (\d+(?:\.\d+)?) · ((Straight|Draw|Fade|Slice|Hook|Push|Pull|Shape unavailable)\. .+)$/,function(m){
 var label=m[3],translated=tz(m[2]);
 var shape=window.Phase3AReport?.shapeName(label,typeof hand==='undefined'?'right':hand);
 return '第 '+m[1]+' 球 · '+(shape?translated.replace(SH(label),shape):translated);
}],
[/^(Straight|Draw|Fade|Slice|Hook|Push|Pull|Shape unavailable)\. (On target|Outside target)\. Carry (\d+) yd, (?:(\d+) yd (left|right) of target|(on the target line))\.$/,function(m){return (m[1]==='Shape unavailable'?'球路資料不足':SH(m[1]))+'。'+(m[2]==='On target'?'落在目標範圍內':'落在目標範圍外')+'。飛行 '+m[3]+' 碼，'+(m[6]?'落在目標線上':'偏'+side(m[5])+' '+m[4]+' 碼')+'。'}],
[/^(Straight|Draw|Fade|Slice|Hook|Push|Pull|Push draw|Pull fade|Right miss|Left miss|On target): (.*)\. Carry (\d+) yd, (\d+) yd (left|right) of target\.$/,function(m){var d=DESCZ(m[2]);return SH(m[1])+'：'+(d||m[2])+'。飛行 '+m[3]+' 碼，偏'+side(m[5])+' '+m[4]+' 碼。'}],
[/^(Straight|Draw|Fade|Slice|Hook|Push|Pull|Push draw|Pull fade|Right miss|Left miss|On target): (.*)\. Carry (\d+) yd, on the target line\.$/,function(m){return SH(m[1])+'：'+(DESCZ(m[2])||m[2])+'。飛行 '+m[3]+' 碼，剛好在目標線上。'}],
[/^on target (\d+)$/,function(m){return '命中 '+m[1]}],
[/^missed (\d+)$/,function(m){return '偏出 '+m[1]}],
[/^Shaded zone = plus or minus 5% of the carry distance of each shot, so it gets wider the farther the ball flies \(about ±([\d.]+) yd at your average carry of (\d+) yd\)$/,function(m){return '綠色陰影 = 每一球飛行距離的 ±5%，球飛得越遠，範圍就越寬（以你平均 '+m[2]+' 碼的飛行距離來看，約 ±'+m[1]+' 碼）'}],
[/^Starts on the target line(?:, varies up to ±([\d.]+)°)?$/,function(m){return '起飛在目標線上'+(m[1]?'，最多晃 ±'+m[1]+'°':'')}],
[/^Starts ([\d.]+)° (left|right)(?:, varies up to ±([\d.]+)°)?$/,function(m){return '起飛偏'+side(m[2])+' '+m[1]+'°'+(m[3]?'，最多晃 ±'+m[3]+'°':'')}],
[/^Goal: height range within ([\d.]+) yards\.$/,function(m){return '目標：各球最高點相差不超過 '+m[1]+' 碼。'}],
[/^Goal: (.*)$/,function(m){var g=GOAL(m[1]);return '目標：'+(g||m[1])}],
[/^Too (low|high)( and inconsistent)? for your (low|medium|high)-flight goal$/,function(m){return '相對你的'+GZ(m[3])+'目標，彈道太'+(m[1]==='low'?'低':'高')+(m[2]?'而且不穩':'')}],
[/^Does not consistently match your (low|medium|high)-flight goal$/,function(m){return '無法穩定打出你要的'+GZ(m[1])}],
[/^Matches your (low|medium|high)-flight goal, but height is not steady$/,function(m){return '符合你的'+GZ(m[1])+'目標，但高度不穩'}],
[/^Matches your (low|medium|high)-flight goal$/,function(m){return '符合你的'+GZ(m[1])+'目標'}],
[/^Too (low|high) to support your (low|medium|high)-flight goal$/,function(m){return '不足以支持你的'+GZ(m[2])+'目標：平均值太'+(m[1]==='low'?'低':'高')}],
[/^Based on your selected flight and measured peak heights, not a universal dynamic-loft target\.$/,function(){return '這是根據你選的球路和實測最高點判斷，不是通用的動態仰角標準。'}],
[/^Next level: ±([\d.]+)(.*)$/,function(m){return '下一級：±'+m[1]+fixu(m[2])}],
[/^✓ already (.*) steady$/,function(m){return '✓ 已經是「'+(LVN[m[1]]||m[1])+'」等級的穩定度'}],
[/^Mostly (draw spin|fade spin|straight spin) \((\d+) of (\d+) shots\)(?:, curve amount varies up to ±([\d.]+)°)?$/,function(m){return '多數是 '+SPIN[m[1]]+'（'+m[3]+' 球裡有 '+m[2]+' 球）'+(m[4]?'，彎曲幅度最多相差 ±'+m[4]+'°':'')}],
[/^The amount of curve changes from shot to shot: face to path varies up to ±([\d.]+)° against a limit of ±([\d.]+)°(, so the curve is not steady\.|, which is within the limit\.)$/,function(m){return '每一球的弧度都不太一樣：桿面與路徑夾角最多晃 ±'+m[1]+'°，上限是 ±'+m[2]+'°'+(m[3].indexOf('not')>0?'，所以弧度不夠穩。':'，沒有超過上限。')}],
[/^Face to path varies up to ±([\d.]+)° against a limit of ±([\d.]+)°(\. The changing curve is the most likely reason the landing spot moves around, even if face angle and club path each look steady\.|\.)$/,function(m){return '桿面與路徑夾角最多晃 ±'+m[1]+'°，上限是 ±'+m[2]+'°。'+(m[3].length>2?'就算桿面角度和桿頭路徑各自看起來很穩，弧度一直在變，也最可能就是落點亂跑的原因。':'')}],
[/^(\d+) of (\d+) on target(?:, (\d+) missed (left|right))?(?:, (\d+) missed (left|right))?$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球命中目標'+(m[3]?'，'+m[3]+' 球偏'+side(m[4]):'')+(m[5]?'，'+m[5]+' 球偏'+side(m[6]):'')}],
[/^· Range: (\d+)–(\d+) yd$/,function(m){return '· 範圍：'+m[1]+'–'+m[2]+' 碼'}],
[/^(\d+) yd$/,function(m){return m[1]+' 碼'}],
[/^(\d+) of (\d+)$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球'}],
[/^shots carried within ±([\d.]+) yd of your average$/,function(m){return '的飛行距離落在你平均的 ±'+m[1]+' 碼以內'}],
[/^Peaks (\d+)–(\d+) ft \(average (\d+) ft\)\. Biggest miss from average: (\d+) ft \(([\d.]+) yards\)\.$/,function(m){return '最高點 '+m[1]+'–'+m[2]+' 呎（平均 '+m[3]+' 呎）。離平均最遠的一球差 '+m[4]+' 呎（約 '+m[5]+' 碼）。'}],
[/^Peak (\d+) ft\.$/,function(m){return '最高點 '+m[1]+' 呎。'}],
[/^Peak-height range ([\d.]+) ft \(([\d.]+) yards\)$/,function(m){return '最高點範圍 '+m[1]+' 呎（'+m[2]+' 碼）'}],
[/^Peaks ([\d.]+)–([\d.]+) ft\. Height range: ([\d.]+) ft \(([\d.]+) yards\)\.$/,function(m){return '最高點 '+m[1]+'–'+m[2]+' 呎。最高點範圍 '+m[3]+' 呎（'+m[4]+' 碼）。'}],
[/^Peaks ([\d.]+)–([\d.]+) ft \(average ([\d.]+) ft\)\. Height range: ([\d.]+) ft \(([\d.]+) yards\)\.$/,function(m){return '最高點 '+m[1]+'–'+m[2]+' 呎（平均 '+m[3]+' 呎）。最高點範圍 '+m[4]+' 呎（'+m[5]+' 碼）。'}],
[/^Peaks (\d+)–(\d+) ft \(average (\d+) ft\)\.$/,function(m){return '最高點 '+m[1]+'–'+m[2]+' 呎（平均 '+m[3]+' 呎）。'}],
[/^Peak ([\d.]+) ft · Carry ([\d.]+) yd(?: · Usual range ([\d.]+)–([\d.]+) ft)?$/,function(m){return '最高點 '+m[1]+' 呎 · 飛行距離 '+m[2]+' 碼'+(m[3]?' · 一般高度 '+m[3]+'–'+m[4]+' 呎':'')}],
[/^All (\d+) shots were (low|medium|high)$/,function(m){return m[1]+' 球全部'+HM(m[2])}],
[/^(\d+) of (\d+) shots were (low|medium|high)$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球'+HM(m[3])}],
[/^Only (\d+) of (\d+) shots matched your (low|medium|high)-flight goal$/,function(m){return m[2]+' 球裡只有 '+m[1]+' 球符合你的'+GZ(m[3])+'目標'}],
[/^(\d+) of (\d+) shots matched your (low|medium|high)-flight goal$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球符合你的'+GZ(m[3])+'目標'}],
[/^All (\d+) shots were (low|medium|high); peaks ([\d.]+)–([\d.]+) ft; height range ([\d.]+) ft \(([\d.]+) yards\)$/,function(m){return m[1]+' 球全部'+HM(m[2])+'；最高點 '+m[3]+'–'+m[4]+' 呎；高度範圍 '+m[5]+' 呎（'+m[6]+' 碼）'}],
[/^(\d+) of (\d+) shots were (low|medium|high); peaks ([\d.]+)–([\d.]+) ft; height range ([\d.]+) ft \(([\d.]+) yards\)$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球'+HM(m[3])+'；最高點 '+m[4]+'–'+m[5]+' 呎；高度範圍 '+m[6]+' 呎（'+m[7]+' 碼）'}],
[/^Only (\d+) of (\d+) shots matched your (low|medium|high)-flight goal; peaks ([\d.]+)–([\d.]+) ft; height range ([\d.]+) ft \(([\d.]+) yards\)$/,function(m){return m[2]+' 球裡只有 '+m[1]+' 球符合你的'+GZ(m[3])+'目標；最高點 '+m[4]+'–'+m[5]+' 呎；高度範圍 '+m[6]+' 呎（'+m[7]+' 碼）'}],
[/^(\d+) of (\d+) shots matched your (low|medium|high)-flight goal; peaks ([\d.]+)–([\d.]+) ft; height range ([\d.]+) ft \(([\d.]+) yards\)$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球符合你的'+GZ(m[3])+'目標；最高點 '+m[4]+'–'+m[5]+' 呎；高度範圍 '+m[6]+' 呎（'+m[7]+' 碼）'}],
[/^Mostly (low|medium|high) \((\d+) of (\d+) shots\); peaks ([\d.]+)–([\d.]+) ft; height range ([\d.]+) ft \(([\d.]+) yards\)$/,function(m){return '多數高度'+HM(m[1])+'（'+m[3]+' 球裡有 '+m[2]+' 球）；最高點 '+m[4]+'–'+m[5]+' 呎；高度範圍 '+m[6]+' 呎（'+m[7]+' 碼）'}],
[/^peaks ([\d.]+)–([\d.]+) ft; height range ([\d.]+) ft \(([\d.]+) yards\)$/,function(m){return '最高點 '+m[1]+'–'+m[2]+' 呎；高度範圍 '+m[3]+' 呎（'+m[4]+' 碼）'}],
[/^Your limit: ±([\d.]+) yards\. Next level \((.*)\): ±([\d.]+) yards\.$/,function(m){var n={'Beginner':'初學','20+ handicap':'20 差點以上','10–19 handicap':'10–19 差點','0–9 handicap':'0–9 差點','Tour':'Tour 職業'}[m[2]]||m[2];return '你的上限 ±'+m[1]+' 碼。下一級（'+n+'）：±'+m[3]+' 碼。'}],
[/^Varied most: (.*)\.$/,function(m){return '變動最大的是'+tn(m[1])+'。'}],
[/^The screenshots showed (.*), but you picked (.*), so we used your pick\.$/,function(m){return '截圖上顯示的是'+m[1].split(' and ').map(function(x){return tz(x)}).join('和')+'，但你選的是'+tz(m[2])+'，所以我們用你選的。'}],
[/^Found on (\d+) shots?$/,function(m){return '找到 '+m[1]+' 球'}],
[/^The ball data comes from (\d+) shots and the club data from (\d+) shots, and they are mostly not the same shots\. We compare averages and steadiness only, and cannot say which club number caused which shot\.$/,function(m){return '球的數據來自 '+m[1]+' 球，桿頭數據來自 '+m[2]+' 球，大部分不是同一球。所以只比較平均和穩定度，沒辦法說哪個桿頭數字造成哪一球的結果。'}],
[/^Only (\d+) shots? (?:was|were) read\. We need at least 4 shots to judge how steady you are\.$/,function(m){return '只讀到 '+m[1]+' 球，至少要 4 球才能判斷穩不穩。'}],
[/^: a pattern problem, so we looked at (.*)\.$/,function(m){return '：是固定問題，所以我們看了'+(LKZ[m[1]]||m[1])+'。'}],
[/^: a consistency problem, so we checked how steady your important club data metrics are, and the swing geometry that create them\.$/,function(){return '：是穩定度問題，所以我們看了重要的桿頭數據穩不穩，還有背後的揮桿幾何數據。'}],
[/^(Direction|Curve|Height|Landing)(, (Direction|Curve|Height|Landing))+$/,function(m){return names(m[0])}],
[/^Launch direction averages ([-\d.]+)°(?: and face angle ([-\d.]+)°)?\. The start line follows the face angle\.( It is the number to move toward the target line\.)?$/,function(m){return '發射方向平均 '+m[1]+'°'+(m[2]?'，桿面角度 '+m[2]+'°':'')+'。起飛方向會跟著桿面角度走。'+(m[3]?'這就是要往目標線調整的數字。':'')}],
[/^(All \d+ shots were (?:low|medium|high)|\d+ of \d+ shots were (?:low|medium|high)|Only \d+ of \d+ shots matched your (?:low|medium|high)-flight goal)\. Your goal is (low|medium|high) \(usual range at your average club speed: (\d+)–(\d+) ft\)\.$/,function(m){return tz(m[1])+'。你的目標是打'+GZ(m[2])+'（以你的平均桿頭速度來看，一般範圍是 '+m[3]+'–'+m[4]+' 呎）。'}],
[/^Dynamic loft averages ([-\d.]+°|not shown) and attack angle averages ([-\d.]+°|not shown)(?: \(typical for (.*): ([-\d.]+)° to ([-\d.]+)°\))?\. These readings can contribute to the flight being too (low|high|far from your goal)\.$/,function(m){var d=m[6]==='low'?'低':m[6]==='high'?'高':'偏離目標';return '動態仰角平均 '+(m[1]==='not shown'?'沒讀到':m[1])+'，入射角平均 '+(m[2]==='not shown'?'沒讀到':m[2])+(m[3]?'（'+club(m[3])+'一般是 '+m[4]+'° 到 '+m[5]+'°）':'')+'。這些讀數可能讓彈道太'+d+'。'}],
[/^(\d+)% of your shots finish (left|right) of the target by more than 5% of the distance\.$/,function(m){return '有 '+m[1]+'% 的球落在目標'+SD(m[2])+'，偏離超過飛行距離的 5%。'}],
[/^Your curve is a main reason \(face to path averages (?:([-+\d.]+)°|not shown)\)\. The options for what would fit are in the curve card above\.$/,function(m){return '球路弧度是主要原因（桿面與路徑夾角平均 '+(m[1]!=null?m[1]+'°':'沒讀到')+'）。想打什麼球路該怎麼配，請看上面球路弧度那張卡片。'}],
[/^Both the start line \(launch direction ([-\d.]+)°\) and the curve(?: \(face to path ([-+\d.]+)°\))? push it (left|right)\.$/,function(m){return '起飛方向（發射方向 '+m[1]+'°）和球路弧度'+(m[2]?'（桿面與路徑夾角 '+m[2]+'°）':'')+'都把球推向'+SD(m[3])+'。'}],
[/^The curve is the cause(?:: face to path averages ([-+\d.]+)° and needs to move toward 0°)?(?: \((?:face angle ([-\d.]+)°, )?club path ([-\d.]+)°\))?\.$/,function(m){return '原因出在球路弧度'+(m[1]?'：桿面與路徑夾角平均 '+m[1]+'°，要往 0° 靠近':'')+((m[2]||m[3])?'（'+(m[2]?'桿面角度 '+m[2]+'°，':'')+'桿頭路徑 '+m[3]+'°）':'')+'。'}],
[/^The start line is the cause: launch direction averages ([-\d.]+)°, so the face angle(?: \(([-\d.]+)°\))? is the number to move\.$/,function(m){return '原因出在起飛方向：發射方向平均 '+m[1]+'°，所以要調的是桿面角度'+(m[2]?'（'+m[2]+'°）':'')+'。'}],
[/^Neither the start line nor the curve explains it on its own\.$/,function(){return '光看起飛方向或球路弧度，都還解釋不了這個結果。'}],
[/^Face to path averages ([-+\d.]+)°\. This number sets the curve, so it needs to move toward (a small negative value|a small positive value|0°)\.$/,function(m){return '桿面與路徑夾角平均 '+m[1]+'°。這個數字決定球路弧度，所以要往'+({'a small negative value':'小一點的負值','a small positive value':'小一點的正值','0°':' 0° '}[m[2]])+'靠近。'}],
[/^The ball starts on line, so the face angle is fine and the club path(?: \(averaging ([-\d.]+)°\))? is the number to move\.$/,function(m){return '球起飛在目標線上，所以桿面角度沒問題，要調的是桿頭路徑'+(m[1]?'（平均 '+m[1]+'°）':'')+'。'}],
[/^Face angle(?: averages ([-\d.]+)°)? and club path(?: averages ([-\d.]+)°)?, so both need a look\.$/,function(m){return '桿面角度'+(m[1]?'平均 '+m[1]+'°':'')+'，桿頭路徑'+(m[2]?'平均 '+m[2]+'°':'')+'，兩個都要看一下。'}],
[/^Your club path averages ([-\d.]+)° and your face angle averages ([-\d.]+)°(?: \(face to path ([-+\d.]+)°\))?\. What would fit depends on the shot you want:$/,function(m){return '你的桿頭路徑平均 '+m[1]+'°，桿面角度平均 '+m[2]+'°'+(m[3]?'（桿面與路徑夾角 '+m[3]+'°）':'')+'。要怎麼配，看你想打哪種球路：'}],
[/^If you want a fade: the club path should be out-to-in \(negative\), with the face angle about half of the path \(for example path .(\d)°, face .(\d)°\)\.$/,function(m){return '想打 Fade：桿頭路徑要由外向內（負值），桿面角度大約是路徑的一半（例如路徑 −'+m[1]+'°、桿面 −'+m[2]+'°）。'}],
[/^If you want a draw: the club path should be in-to-out \(positive\), with the face angle about half of the path \(for example path \+(\d)°, face \+(\d)°\)\.$/,function(m){return '想打 Draw：桿頭路徑要由內向外（正值），桿面角度大約是路徑的一半（例如路徑 +'+m[1]+'°、桿面 +'+m[2]+'°）。'}],
[/^If you want it straight: face to path should be close to 0°\.$/,function(){return '想打直球：桿面與路徑夾角要接近 0°。'}],
[/^We found no problem in the data we could read, but this is not a clean result: (.*)\.$/,function(m){return '讀得到的數據裡沒發現問題，但這次的結果還不算完整：'+GAPS(m[1])+'。'}],
[/^We found nothing to fix in the data we could read, but we could not check everything \((.*)\), so this is not a clean bill of health\.$/,function(m){return '讀得到的數據裡沒看到要修的地方，但有些項目沒辦法檢查（'+GAPS(m[1])+'），所以不能說完全沒問題。'}],
[/^Based on (\d+) shots(, so this is a first look\.|, a good start but not final proof\.)$/,function(m){return '以 '+m[1]+' 球來看，'+(m[2].indexOf('first')>0?'這只是初步的判斷。':'是個不錯的開始，但還不算定論。')}],
[/^Right height on (\d+) of (\d+) shots, compared with your club speed$/,function(m){return m[2]+' 球裡有 '+m[1]+' 球的高度剛好（對照你的桿頭速度）'}],
[/^Shaky: (.*)$/,function(m){return '不太穩的有：'+names(m[1])}],
[/^Possible links: (.*)$/,function(m){return '可能相關的有：'+names(m[1])}],
[/^((?:direction|curve|height|landing): (?:pattern and consistency problem|pattern problem|consistency problem))(, .*)?$/,function(m){return m[0].split(', ').map(function(p){var q=p.split(': ');return names(q[0])+'：'+vtype(q[1])}).join('，')}],
[/^([\d.]+) mm (toe|heel)(?:, ([\d.]+) mm (high|low))?$/,function(m){return '偏'+(m[2]==='toe'?'趾端':'跟端')+' '+m[1]+' mm'+(m[3]?'、偏'+(m[4]==='high'?'高':'低')+' '+m[3]+' mm':'')}],
[/^([\d.]+) mm (high|low)$/,function(m){return '偏'+(m[2]==='high'?'高':'低')+' '+m[1]+' mm'}],
[/^Target: within ±([\d.]+) mm of face centre$/,function(m){return '目標：平均位置在桿面中心 ±'+m[1]+' mm 以內'}],
[/^Consistency goal: within ±([\d.]+)(.*)$/,function(m){return '穩定度目標：±'+m[1]+fixu(m[2])+' 以內'}],
[/^Typical for (.*): ([-\d.]+)° to ([-\d.]+)°$/,function(m){return club(m[1])+'的一般範圍：'+m[2]+'° 到 '+m[3]+'°'}],
[/^Too (low|high) for this club$/,function(m){return '這支球桿的平均值'+(m[1]==='low'?'偏低':'偏高')}],
[/^⚠ (Too far toward the toe|Too far toward the heel|Too low on the face|Too high on the face)$/,function(m){return '⚠ '+({'Too far toward the toe':'平均太偏趾端','Too far toward the heel':'平均太偏跟端','Too low on the face':'平均擊球點太低','Too high on the face':'平均擊球點太高'}[m[1]])}],
[/^Consistency rating: (Excellent|Good|Fair|Needs work|Not shown)$/,function(m){return '穩定度評級：'+({'Excellent':'優秀','Good':'良好','Fair':'尚可','Needs work':'待加強','Not shown':'沒讀到'}[m[1]])}],
[/^⚠ Average is (too high|too low) for a (.*) \(typical ([-\d.]+)° to ([-\d.]+)°\)$/,function(m){return '⚠ '+club(m[2])+'的平均'+(m[1]==='too high'?'偏高':'偏低')+'（一般是 '+m[3]+'° 到 '+m[4]+'°）'}],
[/^Average ([+\-]?[\d.]+)(°| in)? · Consistency ±([\d.]+)(°| in) · (?:Consistency goal|Goal) within ±([\d.]+)(°| in)$/,function(m){return '平均 '+m[1]+(m[2]?fixu(m[2]):'')+' · 穩定度 ±'+m[3]+fixu(m[4])+' · 目標 ±'+m[5]+fixu(m[6])+' 以內'}],
[/^Average ([\d.]+) in (after|before) the ball · Consistency ±([\d.]+) in · (?:Consistency goal|Goal) within ±([\d.]+) in$/,function(m){return '平均最低點在'+(m[2]==='after'?'通過球後':'到球前')+' '+m[1]+' 吋 · 穩定度 ±'+m[3]+' 吋 · 目標 ±'+m[4]+' 吋以內'}],
[/^(\d+) iron$/i,function(m){return m[1]+' 號鐵桿'}],
[/^([A-Z][a-z ]+): (pattern|consistency) problem$/,function(m){return m[1]}]
];

/* ---- engine ---- */
function T1(s){
 if(EX[s]!=null)return EX[s];
 var pre='';if(s.indexOf('→ ')===0){pre='→ ';s=s.slice(2);if(EX[s]!=null)return pre+EX[s]}
 for(var i=0;i<RULES.length;i++){var m=s.match(RULES[i][0]);if(m){var r=RULES[i][1](m);if(r!=null)return pre+r}}
 var lk=s.toLowerCase();if(s.length<32&&TN[lk])return pre+TN[lk];
 var c=club(s);if(c!==s)return pre+c;
 return null}
function tz(raw){if(!raw)return raw;var m=raw.match(/^(\s*)([\s\S]*?)(\s*)$/),core=m[2];if(!core||!/[A-Za-z]/.test(core))return raw;
 var out=T1(core.replace(/\s+/g,' '));
 if(out==null){
  var warning=core.match(/^(⚠\uFE0F?\s+)(.+)$/);
  if(warning){var message=T1(warning[2]);if(message!=null)out=warning[1]+message}
 }
 if(out==null&&core.endsWith('.')){var phrase=T1(core.slice(0,-1));if(phrase!=null)out=phrase+'。'}
 return out==null?raw:(/^[，。；、）]/.test(out)?'':m[1])+out+m[3]}
function translateSummary(text){
 var sentences=text.split(/(?<=[.!?])\s+(?=[A-Z])/);
 return sentences.map(function(sentence){
  if(sentence==='One costly short-carry miss also stood out.'){
   return sentences.some(function(line){return / sample includes a clear contact-related distance loss\.$/.test(line)})
    ?'':'另外，有一球明顯打短。';
  }
  return tz(sentence);
 }).filter(Boolean).join(' ').replace(/([。！？]) /g,'$1');
}
const reportCopy = Object.freeze({
 'summary.distance':()=> '這組球的飛行距離不太穩。',
 'summary.landingBoth':()=> '落點左右兩側都有偏離目標的球。',
 'summary.landingRepeated':({direction})=> '有多球偏離目標'+side(direction)+'。',
 'summary.shapeGoal':({target})=> '不少球和你指定的 '+SH(target[0].toUpperCase()+target.slice(1))+' 球路不同。',
 'summary.landingSide':({direction})=> '落點大多偏'+side(direction)+'。',
 'summary.startUnsteady':()=> '這組球的起飛方向不太穩。',
 'summary.startSide':({direction,unstable})=> '球大多偏'+side(direction)+'起飛'+(unstable?'，起飛方向也不太穩':'')+'。',
 'summary.curveUnsteady':()=> '每球的彎曲方向或幅度差異較大。',
 'summary.curvePattern':({actual,target,unstable})=> '這組球多半打成 '+SH(actual[0].toUpperCase()+actual.slice(1))+(target?'，和你想打的 '+SH(target[0].toUpperCase()+target.slice(1))+' 不同':'')+(unstable?'，彎曲幅度也不太穩':'')+'。',
 'summary.heightUnsteady':()=> '這組球的彈道高度不太穩。',
 'summary.heightMismatch':({target,direction,unstable})=> direction
  ?'球大多飛得比你想要的'+GZ(target)+(direction==='low'?'低':'高')+(unstable?'，高度也不太穩':'')+'。'
  :'這組球還不能穩定打出你想要的'+GZ(target)+'。',
 'summary.heightMatched':({target})=> '整體符合'+GZ(target)+'目標，但每球的高度還不太穩。',
 'summary.contact':()=> '偏離中心的擊球點值得留意，有助於找出怎樣讓飛行距離更穩定。',
 'summary.clear':()=> '這組球暫時沒有明顯的表現問題。',
 'summary.consistencyOnly':()=> '這組球暫時沒有需要優先練習的項目。',
 'summary.consistencyMetrics':({metrics})=>{
  const labels={carry:'飛行距離',apex:'彈道高度',offline:'落點偏離',launch_dir:'起飛方向',ball_speed:'球速'};
  return '超出穩定度標準的項目：'+metrics.map(key=>labels[key]).join('、')+'。';
 },
 'summary.limited':()=> '目前的讀數能說明部分表現，有些項目還需要更多量測。',
 'summary.event':({type,count})=>{
  const descriptions={low_flight:'飛得特別低',high_flight:'飛得特別高',short_carry:'明顯打短',
   right_curve:'明顯往右彎',left_curve:'明顯往左彎',right_finish:'落點明顯偏右',left_finish:'落點明顯偏左',
   start_right:'起飛明顯偏右',start_left:'起飛明顯偏左',speed_loss:'球速明顯偏低'};
  if(!descriptions[type])throw new Error('Unknown report event: '+type);
  return '有'+(count===1?'一':count)+'球'+descriptions[type]+'，值得留意。';
 },
 'example.start':({shot,launch,face})=> '第 '+shot+' 球'+(launch===0?'沿目標線起飛':'起飛偏'+side(launch>0?'right':'left')+' '+Math.abs(launch)+'°')+'，當時桿面角度是 '+face+'°。',
 'example.curve':({shot,axis,faceToPath})=> '第 '+shot+' 球的旋轉軸是 '+axis+'°，當時桿面與路徑夾角是 '+faceToPath+'°。',
 'example.height':({shot,apex,direction,loft,launch,spin,landing})=>{
  const readings=[loft==null?null:'動態仰角 '+loft+'°',launch==null?null:'發射角 '+launch+'°',
   spin==null?null:'轉速 '+spin+' rpm',landing==null?null:'落地角 '+landing+'°'].filter(Boolean);
  return '第 '+shot+' 球飛得'+(direction==='lowest'?'最低':'最高')+'，最高點是 '+apex+' 呎。'+(readings.length?'這球的'+readings.join('、')+'。':'');
 },
 'example.contact':({shot,offset,height,ballSpeed,smash,carry})=>{
  const position=[offset==null?null:'偏'+(offset>=0?'趾端':'跟端')+' '+Math.abs(offset)+' mm',
   height==null?null:'偏'+(height>=0?'高':'低')+' '+Math.abs(height)+' mm'].filter(Boolean);
  const readings=[ballSpeed==null?null:'球速 '+ballSpeed+' mph',smash==null?null:'擊球效率 '+smash,
   carry==null?null:'飛行距離 '+carry+' 碼'].filter(Boolean);
  return '第 '+shot+' 球的擊球點'+position.join('、')+'。桿頭速度接近平常，這球的'+readings.join('、')+'。';
 },
});
window.__reportCopy=reportCopy;
window.__tz=tz;window.__zhDeco=function(root){busy=true;try{walk(root);decoZ()}finally{busy=false}};

var zn=[],za=[];
function tNode(n){var v=n.nodeValue,st=n.__z;if(st&&st.zh===v)return;var p=n.parentNode;if(p&&/^(SCRIPT|STYLE)$/.test(p.nodeName))return;
 var copy=p?.dataset;
 var z=copy?.reportEn!=null?(copy.reportEn===v?copy.reportZh:v):p?.id==='sum'?translateSummary(v):tz(v);
 if(p?.closest?.('.outcome-priority h3, .focus-goal')&&/^\s+$/.test(v))z='';
 if(z!==v){if(!st)zn.push(n);n.__z={en:v,zh:z};n.nodeValue=z}}
var AT=['title','placeholder','aria-label'];
function tAttrs(e){AT.forEach(function(a){var v=e.getAttribute&&e.getAttribute(a);if(!v||!/[A-Za-z]/.test(v))return;var st=e.__za&&e.__za[a];if(st&&st.zh===v)return;var z=tz(v);if(z!==v){e.__za=e.__za||{};if(!st)za.push(e);e.__za[a]={en:v,zh:z};e.setAttribute(a,z)}})}
function walk(root){if(!root)return;if(root.nodeType===3){tNode(root);return}if(root.nodeType!==1)return;tAttrs(root);var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,null),x;while(x=w.nextNode()){if(x.nodeType===3)tNode(x);else tAttrs(x)}}
function revert(){zs.forEach(function(r){var f=r.nodes[0];if(!f||!f.parentNode)return;var t=document.createTextNode(r.en);f.parentNode.insertBefore(t,f);r.nodes.forEach(function(q){if(q.parentNode)q.parentNode.removeChild(q)})});zs=[];zn.forEach(function(n){var st=n.__z;if(st&&n.nodeValue===st.zh)n.nodeValue=st.en;n.__z=null});zn=[];za.forEach(function(e){var o=e.__za||{};Object.keys(o).forEach(function(a){if(e.getAttribute(a)===o[a].zh)e.setAttribute(a,o[a].en)});e.__za=null});za=[];
 document.querySelectorAll('button.term[data-zh]').forEach(function(b){var par=b.parentNode;b.replaceWith(document.createTextNode(b.textContent));par&&par.normalize()})}
var busy=false,mo=null;
function onMut(recs){if(LANG!=='zh')return;if(busy)return;busy=true;try{recs.forEach(function(r){if(r.type==='characterData')tNode(r.target);else if(r.type==='attributes')tAttrs(r.target);else r.addedNodes.forEach(function(n){walk(n)})});decoZ()}finally{busy=false}}
function startObs(){if(mo)return;mo=new MutationObserver(onMut);mo.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:AT})}

/* ---- Chinese glossary linking ---- */
var zmap=null,zrx=null;
function buildZ(){if(typeof GL==='undefined'||!window.GLZ)return;zmap={};var names=[];Object.keys(GL).forEach(function(k){var z=GLZ[k];if(!z)return;[z[0]].concat(z[3]||[]).forEach(function(n){if(n&&!zmap[n]){zmap[n]=k;names.push(n)}})});names.sort(function(a,b){return b.length-a.length});zrx=new RegExp('('+names.map(function(n){return n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}).join('|')+')','g')}
var zs=[];
function decoZ(){if(LANG!=='zh')return;var root=document.getElementById('p2');if(!root||root.classList.contains('hide'))return;if(!zrx)buildZ();if(!zrx)return;
 var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),ns=[],x;while(x=w.nextNode())ns.push(x);
 ns.forEach(function(n){var p=n.parentElement;if(!p||p.closest('.term,button,dt,summary,h1,svg,#sheet,.gl,details.gl'))return;var t=n.nodeValue;if(!/[\u4e00-\u9fff]/.test(t))return;zrx.lastIndex=0;if(!zrx.test(t))return;zrx.lastIndex=0;
  var parts=[],last=0,m;while((m=zrx.exec(t))){if(m.index>last)parts.push(document.createTextNode(t.slice(last,m.index)));var b=document.createElement('button');b.className='term';b.type='button';b.dataset.k=zmap[m[1]];b.dataset.zh='1';b.textContent=m[1];parts.push(b);last=m.index+m[1].length}
  if(last<t.length)parts.push(document.createTextNode(t.slice(last)));
  var par=n.parentNode;if(n.__z){zs.push({nodes:parts,en:n.__z.en});zn=zn.filter(function(q){return q!==n})}
  parts.forEach(function(q){par.insertBefore(q,n)});par.removeChild(n)})}
function unwrapEnTerms(){var root=document.getElementById('p2');if(!root)return;root.querySelectorAll('button.term:not([data-zh])').forEach(function(b){if(b.closest('#gl-list'))return;var par=b.parentNode;b.replaceWith(document.createTextNode(b.textContent));par.normalize()})}

/* ---- glossary data hookup ---- */
function glex(){if(typeof GL==='undefined'||!window.GLZ)return;Object.keys(GL).forEach(function(k){var z=GLZ[k];if(!z)return;if(!TN[k])TN[k]=z[3]&&z[3][0]||z[0];EX[GL[k][0]]=z[0];if(GL[k][1])EX[GL[k][1]]=z[1];if(GL[k][2]&&z[2])EX[GL[k][2]]=z[2]})}

/* ---- language switch ---- */
window.setLang=function(l){LANG=l;try{localStorage.setItem('gsa_lang',l)}catch(e){}document.documentElement.lang=l==='zh'?'zh-Hant':'en';
 document.documentElement.lang=l==='zh'?'zh-Hant':'en';
 var b1=document.getElementById('lang-en'),b2=document.getElementById('lang-zh');if(b1)b1.setAttribute('aria-pressed',l==='en'),b1.classList.toggle('on',l==='en');if(b2)b2.setAttribute('aria-pressed',l==='zh'),b2.classList.toggle('on',l==='zh');
 busy=true;try{revert();if(l==='zh'){unwrapEnTerms();glex();walk(document.body);document.title='數據太多？— 高爾夫擊球分析';decoZ()}else{document.title='Too much data? — Golf Shot Analyzer';var p2=document.getElementById('p2');if(p2&&!p2.classList.contains('hide')&&typeof decorate==='function')decorate(p2)}}finally{busy=false}
 if(l==='zh')startObs()};
window.addEventListener('DOMContentLoaded',function(){var b1=document.getElementById('lang-en'),b2=document.getElementById('lang-zh');if(b1)b1.onclick=function(){setLang('en')};if(b2)b2.onclick=function(){setLang('zh')};if(LANG==='zh')setLang('zh');else setLang('en')});

})();
