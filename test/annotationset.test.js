import {expect} from "chai";
import * as manifesto from "@kshell/manifesto-prezi4";
import * as fs from "node:fs";


let manifest_json  = null;
 
before(function(){
    const manifest_path = './test/fixtures/10_activating_annotations/whale_comment_activating_annotation.json';
    manifest_json = JSON.parse( fs.readFileSync(manifest_path, 'utf8'));
});
               

describe('AnnotationSet', function(){
    let annotationset = null;
    it('loadFromManifest', function() {
        expect(manifest_json).to.exist; 
        const manifest = manifesto.buildManifest(manifest_json);
        expect(manifest).to.be.instanceOf(manifesto.Manifest);
        
        annotationset = manifesto.AnnotationSet.loadFromManifest(manifest);
        
        expect(annotationset).to.have.lengthOf(8); 
    });
    
    it('targetChainIncludes for Scene', function() {
        const sceneId="https://example.org/iiif/scene1";
        const res = annotationset.targetChainIncludes(sceneId);                
        expect(res).to.have.lengthOf(8); 
    });
    
    it('targetChainIncludes for commenting Annotation', function() {
        const annoId="https://example.org/iiif/3d/anno5";
        const res = annotationset.targetChainIncludes(annoId);                
        expect(res).to.have.lengthOf(1); 
    });

    it('analyzes activating annotations', function(){
    
        const res = manifesto.cac_triples(annotationset);
        expect(res).to.have.lengthOf(2);
        
        const activated_cameras = manifesto.cac_cameras(res);
        expect(activated_cameras).to.have.lengthOf(2);
        
        const cameras = annotationset   .filterByMotivation("painting")
                                        .filterByCamera();
                                        
        expect(cameras).to.have.lengthOf(2);
        
        const free_cameras = cameras.excluding(activated_cameras);
        expect(free_cameras).to.have.lengthOf(0);

    });
    
    it('expand a painting annotation', function(){
        const anno = annotationset.getById("https://example.org/iiif/3d/anno6");
        const expans = manifesto.expand_annotation( anno );
        expect(expans).to.exist;
        
        expect(expans.body.transforms).to.have.lengthOf(1);
        expect(expans.body.source.ResourceType).to.equal("PerspectiveCamera");
        
        expect(expans.target.transforms).to.have.lengthOf(1);
        expect(expans.target.transforms[0].ResourceType).to.equal("TranslateTransform");
        expect(expans.target.transforms[0].Components[0]).to.equal(-0.25);
        expect(expans.target.transforms[0].Components[1]).to.equal(0.0);  
        expect(expans.target.transforms[0].Components[2]).to.equal(-0.5);    
        expect(expans.target.source.ResourceType).to.equal("Scene");
    });
    
});

