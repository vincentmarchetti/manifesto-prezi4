import {Annotation} from "./Annotation.js";
import {AnnotationPage} from "./AnnotationPage.js";
import {Manifest} from "./Manifest.js";
import {Scene} from "./Scene.js";
import {Canvas} from "./Canvas.js";

type Container = Scene | Canvas;
/*
AnnotationSet is a container for Annotation resources. It is intended to
be a single location for code logic that filters and Annotation by properties,
and also to support logical structure in the network of Annotations

An example of such a network would be the structure of 
1. painting annotation for a Camera
2. commenting annotation for a TextualBody intended to be a visual label
3. activating comment that supports switching to the Camera when there is a activation 
event on the label
*/

export class AnnotationSet {
    // store will be used as a map for id:string -> Annotation
    
    // Object class and instance methods:
    // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object
    private store:Object = new Object();
    
    constructor( annotations:Annotation[]){
        console.log(`in constructor : annotations: ${annotations.length}`);
        annotations.forEach( (anno:Annotation) => {
            this.store[anno.ResourceId] = anno;
            //Object.defineProperty(this.store, anno.ResourceId, { value: anno });
        });
    };
    
    get length():number {
        return Object.values(this.store).length;
    };
    
    public containsById(id:string):boolean{
        return this.store[id] != null;
    };
    
    public getById(id:string):Annotation{
        const val = this.store[ id ];
        if (val == null)
            throw new Error(`AnnotationSet: invalid getById for ${id}`);
        return val;
    };
    
    static loadFromManifest(manifest:Manifest):AnnotationSet{
        const pages: AnnotationPage[] = ( () => {
            var accum: AnnotationPage[] = [];
            // dev note 11/25/2026: Using the javascript spread operator here
            // to concatenate AnnotationPage elements into accum
            // it is unfortunate that in IIIF spec the manifest property is called
            // annotations, even though its values is an array of AnnotationPage resources
            accum.push( ...manifest.Annotations );
            manifest.Items.forEach( (item:Container) => {
                accum.push( ...item.Items );
                accum.push( ...item.Annotations );
            });           
            return accum;            
        })();
        console.log(`pages: ${pages.length}`);
        const annotations = pages.reduce( 
            ((accum:Annotation[], page:AnnotationPage) => {
                accum.push( ...page.Items );
                return accum;
                }), [] as Annotation[]
        );
        console.log(`annotations: ${annotations.length}`);
        return new AnnotationSet( annotations);        
    };
}