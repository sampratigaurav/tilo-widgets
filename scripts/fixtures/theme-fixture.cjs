// This factory is also serialized into temporary browser and Scriptable test bundles.
function fixtureDefinition(original) {
  return {
    ...original,
    id:'stage4b-fixture-only',
    label:'Stage 4B fixture',
    tokens:{...original.tokens, background:'#12182B', white:'#F6D286',
      inactive:'#303B60', secondary:'#CCDDFE', divider:'#465685', dim:'#A9BCDE',
      gap:.42, roundness:.2, segments:36},
    editions:{...original.editions, white:'#F6D286', lavender:'#DC9EFF', phosphor:'#88F0AE'},
    presets:{...original.presets, 'soft-glow':{glow:.32,brightness:.8}, night:{glow:.09,brightness:.36}},
    typography:{labelFont:'system'},
    components:{
      led({intensity,w,h,emitDefault}) {
        emitDefault(intensity ? {color:'#D0F2C7', glow:0, radius:Math.min(w,h)*.25} : {});
      },
    },
    layouts:{
      clock:{signature({options,model,frame,renderDefault}) {
        return [...renderDefault(),{
          type:'text', text:'FIXTURE / '+model.primary.minutes, x:frame.outputWidth/4, y:6,
          w:frame.outputWidth/2, h:10, size:7, align:'center', color:options.theme.tokens.white, font:'system',
        }];
      }},
    },
  };
}

function injectTheme(source) {
  const needle = 'const registry = createRegistry([definition]);';
  if (!source.includes(needle)) throw new Error('Production theme registry entry not found');
  return source.replace(needle, () => 'const registry = createRegistry([definition, ('+
    fixtureDefinition.toString()+')(definition)]);');
}
module.exports = {fixtureDefinition,injectTheme};
