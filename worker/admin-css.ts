export const css = `
*{box-sizing:border-box}
body{margin:0;background:#f7f7f7;color:#33343f;font:400 16px/24px 'Public Sans',system-ui,-apple-system,'Segoe UI',sans-serif}
a{color:#1d5f2f}a:hover{color:#144221}
:focus-visible{outline:3px solid #1d5f2f;outline-offset:2px}
.top{background:#144221;color:#fff;padding:12px 24px;display:flex;justify-content:space-between;align-items:center;gap:16px}
.mark{color:#fff;text-decoration:none;font-weight:700;font-size:18px}.mark:hover{color:#fff}.mark span{font-weight:400;color:#dde7e0}
.top :focus-visible{outline-color:#f8bd26}
.link{background:none;border:0;color:#fff;font:inherit;text-decoration:underline;cursor:pointer;padding:10px 0;min-height:44px}
main{max-width:1180px;margin:0 auto;padding:32px 24px 80px}
h1{margin:0 0 20px;font-size:30px;line-height:36px;letter-spacing:-.02em;overflow-wrap:anywhere}
h2{margin:0 0 16px;font-size:18px;line-height:24px}
.card{background:#fff;border:1px solid #dde7e0;border-radius:16px;padding:24px;margin:0 0 20px}
.login{max-width:420px;margin:48px auto}.narrow{max-width:560px}
label{display:block;font-weight:600;font-size:15px;margin:0 0 16px}
input,select,textarea{display:block;width:100%;margin-top:6px;padding:11px 14px;min-height:48px;border:1px solid #5f6176;border-radius:10px;background:#fff;color:inherit;font-family:inherit;font-size:16px;font-weight:400;line-height:24px}
textarea{resize:vertical}
input:focus,select:focus,textarea:focus{outline:3px solid #1d5f2f;outline-offset:1px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:10px 22px;border:1.5px solid #1d5f2f;border-radius:999px;background:#1d5f2f;color:#fff;font-family:inherit;font-size:16px;font-weight:600;line-height:24px;text-decoration:none;cursor:pointer}
.btn:hover{background:#144221;border-color:#144221;color:#fff}
.small{min-height:44px;padding:8px 18px;font-size:15px}
.ghost{background:#fff;color:#1d5f2f}.ghost:hover{background:#dde7e0;color:#144221;border-color:#1d5f2f}
.danger{background:#b3261e;border-color:#b3261e}.danger:hover{background:#8c1d18;border-color:#8c1d18}
.row{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0 8px}
.error,.warn{background:#fdeceb;color:#8c1d18;border-radius:10px;padding:12px 14px;margin:0 0 16px}
.warn{background:#fff5d9;color:#5c4403;margin:16px 0 0}
.ok{background:#dde7e0;color:#144221;border-radius:10px;padding:10px 14px;margin:0 0 16px}
.tabs{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}
.tabs a{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:8px 16px;border:1.5px solid #c8c9d3;border-radius:999px;background:#fff;color:#33343f;text-decoration:none;font-weight:600;font-size:15px}
.tabs a[aria-current]{background:#1d5f2f;border-color:#1d5f2f;color:#fff}
.tabs span{font-weight:400}
.search{display:flex;gap:10px;margin:0 0 20px;max-width:560px}.search input[type=search]{margin:0;flex:1;min-width:0}
.tablewrap{overflow-x:auto}
table{width:100%;border-collapse:collapse}
.list{background:#fff;border:1px solid #dde7e0}
th{text-align:left;font-size:14px;font-weight:600;color:#5f6176;padding:12px 14px;border-bottom:1px solid #c8c9d3;white-space:nowrap}
td{padding:14px;border-bottom:1px solid #dde7e0;vertical-align:top;font-variant-numeric:tabular-nums}
td small{display:block;color:#5f6176;font-size:14px;line-height:20px}
.list td:nth-child(2),.list td:nth-child(3){white-space:nowrap}
.r{text-align:right}
.who{font-weight:600;overflow-wrap:anywhere}
.loads td:first-child{overflow-wrap:anywhere}
.loads tfoot td{white-space:nowrap !important}.loads tfoot th,.loads tfoot td{border-bottom:0;color:#33343f;font-size:16px;font-weight:700;white-space:normal}
.need{color:#8a5a00;font-weight:600}
.st{display:inline-block;padding:2px 12px;border-radius:999px;font-size:14px;font-weight:600;background:#ececf0;color:#33343f}
.st.new{background:#f8bd26}.st.contacted{background:#dde7e0;color:#144221}.st.quoted{background:#1d5f2f;color:#fff}
.empty{background:#fff;border:1px dashed #c8c9d3;border-radius:16px;padding:40px 24px;text-align:center;color:#5f6176}
.pager{display:flex;gap:20px;margin-top:20px}
.back{margin:0 0 12px}.sub{margin:-12px 0 24px;color:#5f6176}
.head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
.cols{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:20px;align-items:start}
dl{display:grid;grid-template-columns:110px minmax(0,1fr);gap:10px 16px;margin:0}dt{color:#5f6176}dd{margin:0;overflow-wrap:anywhere}
.phones{display:flex;flex-wrap:wrap;gap:4px 16px}.wa{white-space:nowrap}
.pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.muted{color:#5f6176;margin:8px 0 0;overflow-wrap:anywhere}
.big{font-size:22px;line-height:30px;font-weight:700;margin:0}
.billimg{display:block;width:100%;max-height:420px;object-fit:contain;background:#f7f7f7;border-radius:10px;margin-top:12px}
.del a{color:#8c1d18}
@media (max-width:860px){
.cols{grid-template-columns:minmax(0,1fr)}
main{padding:24px 16px 64px}
.list,.list tbody,.list tr,.list td,.loads,.loads tbody,.loads tr,.loads td{display:block;width:100%}
.list{background:none;border:0}
thead{display:none}
.list tr,.loads tbody tr{background:#fff;border:1px solid #dde7e0;border-radius:14px;padding:12px 16px;margin-bottom:12px}
.list td,.loads td{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 16px;overflow-wrap:anywhere;padding:6px 0;border:0;text-align:right;white-space:normal !important}
.list td::before,.loads td[data-l]::before{content:attr(data-l);color:#5f6176;text-align:left;flex:none}
.list td small{flex-basis:100%}
.loads td[data-l="Appliance"]{flex-direction:column;flex-wrap:nowrap;text-align:left;align-items:stretch}
.loads tfoot,.loads tfoot tr{display:flex;justify-content:space-between;width:100%}.loads tfoot th,.loads tfoot td{width:auto;padding:8px 0}
}
@media print{.top,.noprint,.back,[data-print],.row,.ok{display:none !important}body{background:#fff}main{padding:0;max-width:none}.card{border:0;padding:0 0 16px;break-inside:avoid}.cols{display:block}a{color:inherit;text-decoration:none}.wa{display:none}}
`;
