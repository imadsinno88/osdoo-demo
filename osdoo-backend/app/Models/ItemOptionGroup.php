namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ItemOptionGroup extends Model
{
    protected $fillable = [
        'item_id',
        'group_id'
    ];
}