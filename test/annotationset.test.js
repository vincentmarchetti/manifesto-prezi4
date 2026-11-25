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
    
});

