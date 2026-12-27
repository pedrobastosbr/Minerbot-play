import {storage as localStorage} from './../../preview-storage.mjs';
import {classicRun} from './classic.mjs';
import {campaign} from './classic-maps.mjs';

export async function loadV100Challenge(){
 return {source:campaign(),options:{practice:true,classic:classicRun(localStorage)}};
}
