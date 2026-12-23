import {Annotation} from "./Annotation.js";
import {AnnotationPage} from "./AnnotationPage.js";
import {Manifest} from "./Manifest.js";
import {Scene} from "./Scene.js";
import {Canvas} from "./Canvas.js";
import {JSONLDResource} from "./JSONLDResource.js";
import {SpecificResource} from "./SpecificResource.js";
import {ITransform, TranslateTransform} from "./Transform.js";
import {PointSelector} from "./PointSelector.js";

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
    
    get getFirst():Annotation{
        if (this.length < 1)
            throw new Error(`AnnotationSet:getFirst: instance is empty`);
        return Object.values(this.store)[0];
    }
    
    public toArray():Annotation[]{
        return Object.values(this.store);
    }
    
    public containsById(id:string):boolean{
        return this.store[id] != null;
    };
    
    public getById(id:string):Annotation{
        const val = this.store[ id ];
        if (val == null)
            throw new Error(`AnnotationSet: invalid getById for ${id}`);
        return val;
    };
    
    public excluding(subtrahend:AnnotationSet):AnnotationSet{
        return new AnnotationSet(
            Object.values(this.store).filter( ((anno:Annotation):boolean => {
                return !this.containsById(anno.ResourceId);
            })
        ));
    };
    
    public filterByMotivation(motivation:string):AnnotationSet{
        return new AnnotationSet(
            Object.values(this.store).filter( (anno:Annotation):boolean => {
                return anno.Motivation.includes(motivation);
            })
        );
    }
    
    public filterByCamera():AnnotationSet{
        return new AnnotationSet(
            Object.values(this.store).filter( (anno:Annotation):boolean => {
                return (AnnotationSet.unwrapSpecificResource(anno.Body) as any).isCamera;
            })
        );
    }
    
    public filterByModel():AnnotationSet{
        return new AnnotationSet(
            Object.values(this.store).filter( (anno:Annotation):boolean => {
                return (AnnotationSet.unwrapSpecificResource(anno.Body) as any).isModel;
            })
        );
    }
    
    public filterByLight():AnnotationSet{
        return new AnnotationSet(
            Object.values(this.store).filter( (anno:Annotation):boolean => {
                return (AnnotationSet.unwrapSpecificResource(anno.Body) as any).isLight;
            })
        );
    }


    
    /*
    Developer note: Following is an example of using the rest operator ...
    in a function declaration.
    
    Code that calls this function do so with a comma-separated sequence of
    arguments, which are gathered up into an array
    */
    static intersection(...sets:AnnotationSet[]):AnnotationSet{
        if (sets.length == 0)
            return new AnnotationSet( [] as Annotation[]);
        else if (sets.length == 1)
            return sets[0];
        else{
            return new AnnotationSet(
                Object.values(sets[0].store).filter( (anno:Annotation):boolean => {
                    for (var i=1; i< sets.length; ++i)
                        if (!sets[i].containsById(anno.ResourceId)) 
                            return false;
                    return true;
                })
            )
        }
    }
    
    
    private static unwrapSpecificResource( resource:JSONLDResource, depthLimit:number = 32):JSONLDResource{
        if (depthLimit <= 0)
            throw new Error(`AnnotationSet.unwrapSpecificResource : exceed depthLimit`);

        if ((resource as any).isSpecificResource)
            return AnnotationSet.unwrapSpecificResource((resource as SpecificResource).Source,
                    depthLimit-1);
        else
            return resource;
    }
    
    private targetChainTest(resource:JSONLDResource, id:string, depthLimit:number=32):boolean{
        if (depthLimit <= 0)
            throw new Error(`AnnotationSet.targetChainTest : exceed depthLimit`);
            
        const unw = AnnotationSet.unwrapSpecificResource(resource);
        if (unw.ResourceId == id)
            return true;
        else if ((unw as any).isAnnotation){
            if (this.containsById(unw.ResourceId))
                return this.targetChainTest(this.getById(unw.ResourceId).Target, id, depthLimit-1);
            else
                return false;
        }
        else 
            return false;
    }
    
    private bodyChainTest(resource:JSONLDResource, id:string, depthLimit:number=32):boolean{
        if (depthLimit <= 0)
            throw new Error(`AnnotationSet.bodyChainTest : exceed depthLimit`);
            
        const unw = AnnotationSet.unwrapSpecificResource(resource);
        if (unw.ResourceId == id)
            return true;
        else if ((unw as any).isAnnotation){
            if (this.containsById(unw.ResourceId))
                return this.targetChainTest(this.getById(unw.ResourceId).Body, id, depthLimit-1);
            else
                return false;
        }
        else 
            return false;
    }

    public targetChainIncludes(id:string):AnnotationSet {
        const accum:Annotation[] = Object.values(this.store).filter(
            ((anno:Annotation):boolean => {
                return this.targetChainTest(anno.Target,id);
            })
        );
        return new AnnotationSet(accum);
    }
    
    public bodyChainIncludes(id:string):AnnotationSet {
        const accum:Annotation[] = Object.values(this.store).filter(
            ((anno:Annotation):boolean => {
                return this.bodyChainTest(anno.Body,id);
            })
        );
        return new AnnotationSet(accum);
    }
    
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
};

export type CACTriple = {
    camera     : Annotation,
    activating : Annotation,
    commenting : Annotation
};

export function cac_triples(annotationset:AnnotationSet):CACTriple[]{
    const cameras = annotationset   .filterByMotivation("painting")
                                    .filterByCamera();

    const activatings = annotationset.filterByMotivation("activating");
    const commentings = annotationset.filterByMotivation("commenting");
    
    return cameras.toArray().reduce((accum:CACTriple[], camera:Annotation):CACTriple[] => {
            return commentings.toArray().reduce( (accum:CACTriple[], comment:Annotation):CACTriple[] => {
                return activatings .targetChainIncludes(comment.ResourceId)
                            .bodyChainIncludes(camera.ResourceId)
                            .toArray()
                            .reduce( (accum:CACTriple[], activ:Annotation):CACTriple[] => {
                                return  [...accum, 
                                            {
                                                "activating" : activ,
                                                "commenting" : comment,
                                                "camera"     : camera
                                            }
                                        ];
                            }, accum);                                
            }, accum);  
        },[] as CACTriple[]);
}

export function cac_cameras( triples:CACTriple[]):AnnotationSet {
    return new AnnotationSet(
        triples.map( (triple:CACTriple):Annotation => triple.camera)
    );
}


/*
Developer note: THe following types and expansions has no intrinsic analysis,
it just gathers the tedium of testing for the existence of a SpecificResource wrapper
and dealing with PointSelectors for geometry, in one place
*/

export type BodyTargetExpansion = {
    specifier : SpecificResource | null,
    source    : JSONLDResource,
    transforms: ITransform[]
}

export type AnnotationExpansion = {
    body : BodyTargetExpansion,
    target : BodyTargetExpansion,
    annotation : Annotation
}

function convert_PointSelector_to_ITransform(ps: PointSelector): ITransform {
    const pd_data = {
        type: "TranslateTransform"
    };
    ["x","y","z"].forEach( (c:string, index:number) => {
        pd_data[c] = ps.Components[index];
    });
    return (new TranslateTransform(pd_data)) as ITransform;
}

/*
TODO: 20261202
insert a port and replacement for SceneRender.translation_from_lookat( lookAt:manifesto.JSONLDResource) : Translation
here
*/

/*
developer reminder 20261202
This code may be confusing until you remember that the property named
Transform in SpecificResource class is typed as manifesto.Transform[]
*/
export function expand_annotation(anno:Annotation): AnnotationExpansion {
    
    
    const extract_transforms =  (resource:JSONLDResource ):ITransform[] => {
        if ((resource as any).isSpecificResource){
            if ((resource as any).Selector?.isPointSelector){
                return [ convert_PointSelector_to_ITransform(
                    (resource as any).Selector as PointSelector
                )] as ITransform[];
            }
            else
                return (resource as SpecificResource).Transform;                 
        }
        return ([] as ITransform[]);
    };
    
    const extract_source =  (resource:JSONLDResource ):JSONLDResource => {
        if ((resource as any).isSpecificResource)
            return (resource as SpecificResource).Source;
        else
            return resource;
    };
    
    const extract_specifier = ( resource:JSONLDResource ):SpecificResource | null => {
        if ((resource as any).isSpecificResource)
            return resource as SpecificResource;
        else
            return null;
    }

    return {
        body : {
            source : extract_source(anno.Body),
            transforms : extract_transforms( anno.Body),
            specifier : extract_specifier(anno.Body)
            },
        target : {
            source : extract_source(anno.Target),
            transforms : extract_transforms( anno.Target),
            specifier : extract_specifier(anno.Target)
            },
        annotation : anno        
    }
}